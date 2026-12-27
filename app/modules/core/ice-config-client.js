/**
 * Health Vibe AI - Resilient WebRTC ICE/TURN Client Helper
 * Drop-in utility for video consultation rooms (including PR 7 video-room.js):
 * - Fetches short-lived TURN credentials from GET /api/telehealth/ice-servers.
 * - Monitors ICE connection state with a 10-second timeout watchdog.
 * - Automatically triggers audio-only and optional phone fallback on NAT/network failure.
 */

(function () {
  const DEFAULT_CONNECT_TIMEOUT_MS = 10000;

  async function fetchIceServers({ apiBaseUrl = '', authToken = null, fetchFn = null } = {}) {
    const doFetch = fetchFn || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) {
      throw new Error('Fetch API unavailable to retrieve ICE/TURN configuration.');
    }

    const base = String(apiBaseUrl || '').replace(/\/$/, '');
    const headers = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const res = await doFetch(`${base}/api/telehealth/ice-servers`, {
      method: 'GET',
      headers,
      cache: 'no-store'
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch ICE/TURN servers (HTTP ${res.status}).`);
    }
    return res.json();
  }

  function createResilientPeerConnection({
    iceConfig,
    localStream = null,
    onFallbackToAudio = null,
    onFallbackToPhone = null,
    onConnected = null,
    timeoutMs = DEFAULT_CONNECT_TIMEOUT_MS
  } = {}) {
    const iceServers = (iceConfig && Array.isArray(iceConfig.iceServers) && iceConfig.iceServers.length)
      ? iceConfig.iceServers
      : [{ urls: 'stun:stun.l.google.com:19302' }];

    const pc = new RTCPeerConnection({
      iceServers,
      iceTransportPolicy: (iceConfig && iceConfig.iceTransportPolicy) || 'all'
    });

    const fallbackCfg = (iceConfig && iceConfig.fallback) || {};
    const effectiveTimeoutMs = Number(fallbackCfg.autoFallbackTimeoutMs || timeoutMs || DEFAULT_CONNECT_TIMEOUT_MS);
    let settled = false;
    let timer = null;

    const triggerFallback = (reason) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);

      // Step 1: Switch to audio-only by disabling video tracks to preserve voice bandwidth
      if (localStream && typeof localStream.getVideoTracks === 'function') {
        localStream.getVideoTracks().forEach(track => { track.enabled = false; });
      }
      if (typeof onFallbackToAudio === 'function') {
        onFallbackToAudio({ reason, audioBitrateBps: fallbackCfg.audioBitrateBps || 32000 });
      }
      // Step 2: Surface phone fallback if configured
      if (fallbackCfg.phoneFallbackEnabled && fallbackCfg.fallbackPhone && typeof onFallbackToPhone === 'function') {
        onFallbackToPhone({ reason, phone: fallbackCfg.fallbackPhone, telUri: `tel:${fallbackCfg.fallbackPhone}` });
      }
    };

    timer = setTimeout(() => {
      if (pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed') {
        triggerFallback('ICE_CONNECT_TIMEOUT_10S');
      }
    }, effectiveTimeoutMs);

    pc.addEventListener('iceconnectionstatechange', () => {
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        settled = true;
        if (timer) clearTimeout(timer);
        if (typeof onConnected === 'function') onConnected({ state });
      } else if (state === 'failed') {
        triggerFallback('ICE_CONNECTION_FAILED');
      }
    });

    return pc;
  }

  if (typeof window !== 'undefined') {
    window.HealthVibeIceClient = {
      fetchIceServers,
      createResilientPeerConnection,
      DEFAULT_CONNECT_TIMEOUT_MS
    };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      fetchIceServers,
      createResilientPeerConnection,
      DEFAULT_CONNECT_TIMEOUT_MS
    };
  }
})();
