/**
 * Health Vibe AI - Medical Cloud Storage Client SDK
 *
 * Implements client-side controls for:
 * 1. Zero-Trust Direct Uploads (pre-signed PUT to S3 / GCS / Vault).
 * 2. Pre-flight security validation (MIME, size, executable extension defenses).
 * 3. Client-side SHA-256 integrity calculation using Web Crypto API.
 * 4. Upload progress tracking without routing heavy bytes through the API server.
 * 5. Quarantine status handling (HTTP 423 Locked handling with clinical user alerts).
 * 6. Secure time-bounded preview/download request.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MedicalCloudStorageClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const BUCKET_TYPES = {
    MEDICAL_REPORTS: 'medical-reports',
    DOCTOR_CREDENTIALS: 'doctor-credentials',
    DIAGNOSTIC_IMAGES: 'diagnostic-images'
  };

  const BLOCKED_EXTENSIONS = [
    '.exe', '.dll', '.bat', '.cmd', '.com', '.msi', '.ps1', '.sh', '.js', '.vbs',
    '.scr', '.jar', '.apk', '.dmg', '.pif', '.application', '.gadget', '.hta'
  ];

  /**
   * Compute SHA-256 checksum of a File or Blob using Web Crypto API.
   */
  async function computeFileSha256(file) {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback in Node.js test environment
    if (typeof require === 'function') {
      const nodeCrypto = require('crypto');
      const buffer = Buffer.from(await file.arrayBuffer());
      return nodeCrypto.createHash('sha256').update(buffer).digest('hex');
    }
    return null;
  }

  /**
   * Validate file on client side before touching the network
   */
  function preflightValidate(bucketType, file) {
    if (!file) throw new Error('No file provided for upload.');

    const name = String(file.name || '').toLowerCase();
    for (const ext of BLOCKED_EXTENSIONS) {
      if (name.endsWith(ext)) {
        throw new Error(`Executable file types are strictly prohibited for medical security: ${ext}`);
      }
    }

    if (file.size <= 0) {
      throw new Error('File size is empty (0 bytes).');
    }

    if (bucketType === BUCKET_TYPES.MEDICAL_REPORTS) {
      if (file.type !== 'application/pdf' && !name.endsWith('.pdf')) {
        throw new Error('Medical reports bucket only accepts PDF files.');
      }
      if (file.size > 15 * 1024 * 1024) {
        throw new Error('Medical reports must not exceed 15 MB.');
      }
    } else if (bucketType === BUCKET_TYPES.DOCTOR_CREDENTIALS) {
      if (file.size > 20 * 1024 * 1024) {
        throw new Error('Doctor credential files must not exceed 20 MB.');
      }
    } else if (bucketType === BUCKET_TYPES.DIAGNOSTIC_IMAGES) {
      if (file.size > 50 * 1024 * 1024) {
        throw new Error('Diagnostic images must not exceed 50 MB.');
      }
    }

    return true;
  }

  /**
   * Execute Direct Cloud Upload Workflow:
   * 1. Preflight validation
   * 2. Calculate SHA-256
   * 3. Request pre-signed URL from Health Vibe API
   * 4. Direct PUT upload to S3 / GCS
   * 5. Confirm upload with checksum to initiate quarantine & antivirus scan
   */
  async function uploadMedicalFile({
    apiBaseUrl = '',
    authToken,
    bucketType,
    file,
    caseId = null,
    patientId = null,
    doctorId = null,
    appId = null,
    tenantId = null,
    onProgress = null
  }) {
    // 1. Pre-flight check
    preflightValidate(bucketType, file);

    // 2. Compute integrity checksum
    const sha256 = await computeFileSha256(file);

    // 3. Request Pre-Signed Upload URL
    const presignRes = await fetch(`${apiBaseUrl}/api/storage/presigned-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify({
        bucketType,
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        fileSize: file.size,
        caseId,
        patientId,
        doctorId,
        appId,
        tenantId
      })
    });

    if (!presignRes.ok) {
      const errData = await presignRes.json().catch(() => ({}));
      throw new Error(errData.message || `Failed to acquire cloud upload ticket (HTTP ${presignRes.status})`);
    }

    const { fileId, uploadUrl, headers } = await presignRes.json();

    // 4. Direct Upload (PUT) to Cloud Storage
    const uploadHeaders = {
      ...(headers || {}),
      'Content-Type': file.type || 'application/octet-stream'
    };

    if (typeof XMLHttpRequest !== 'undefined' && typeof onProgress === 'function') {
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        Object.keys(uploadHeaders).forEach(k => xhr.setRequestHeader(k, uploadHeaders[k]));

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            const percent = Math.round((evt.loaded / evt.total) * 100);
            onProgress(percent);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Direct cloud upload failed with status ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('Network error during direct cloud upload.'));
        xhr.send(file);
      });
    } else {
      // Standard fetch upload
      const directUploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: uploadHeaders,
        body: file
      });
      if (!directUploadRes.ok) {
        throw new Error(`Direct cloud storage upload failed with HTTP ${directUploadRes.status}`);
      }
      if (typeof onProgress === 'function') onProgress(100);
    }

    // 5. Confirm Upload with SHA-256
    const confirmRes = await fetch(`${apiBaseUrl}/api/storage/confirm-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify({
        fileId,
        clientChecksum: sha256
      })
    });

    if (!confirmRes.ok) {
      const confirmErr = await confirmRes.json().catch(() => ({}));
      throw new Error(confirmErr.message || 'Failed to confirm upload with security service.');
    }

    const confirmData = await confirmRes.json();

    return {
      fileId,
      sha256,
      status: confirmData.status || 'upload_confirmed_quarantined',
      scanStatus: confirmData.scanStatus || 'quarantined',
      availability: confirmData.availability || 'quarantined',
      message: confirmData.message
    };
  }

  /**
   * Request pre-signed download / preview URL with zero-trust quarantine protection.
   */
  async function requestDownloadUrl({
    apiBaseUrl = '',
    authToken,
    fileId,
    purpose = 'clinical_review'
  }) {
    const res = await fetch(`${apiBaseUrl}/api/storage/presigned-download`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify({ fileId, purpose })
    });

    if (res.status === 423) {
      const err = new Error('File is currently locked in security quarantine awaiting malware verification.');
      err.code = 'FILE_QUARANTINED';
      err.status = 423;
      throw err;
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err = new Error(errData.message || `Download access denied (HTTP ${res.status})`);
      err.code = errData.error || 'DOWNLOAD_FAILED';
      throw err;
    }

    return await res.json();
  }

  return {
    BUCKET_TYPES,
    BLOCKED_EXTENSIONS,
    computeFileSha256,
    preflightValidate,
    uploadMedicalFile,
    requestDownloadUrl
  };
});
