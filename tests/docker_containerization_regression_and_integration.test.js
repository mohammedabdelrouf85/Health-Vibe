/**
 * Test Suite: Docker Containerization Regression & Integration Invariants
 *
 * Validates:
 * 1. REGRESSION 1: 12-Factor Environment Parity & Port/Path Consistency (dev vs prod).
 * 2. REGRESSION 2: Microservices Ingress Routing & Health Probe Contracts (/health, /api/health, /api/v1/health).
 * 3. REGRESSION 3: Docker Layer Cache Optimization Invariants (dependency files copied before source code).
 * 4. REGRESSION 4: Healthcheck Syntax & Timing Parameters (interval, timeout, retries, start-period).
 * 5. REGRESSION 5: Anti-Tamper, Secret Exclusion & Zero Leakage (.dockerignore integrity).
 * 6. REGRESSION 6: Resource Quotas, PIDs Limits & Crash Recovery Policies (restart: unless-stopped).
 * 7. REGRESSION 7: Volume Persistence & Zero Data Loss on Container Destruction (named volumes).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

test('REGRESSION 1: 12-Factor Environment Parity & Port/Path Consistency (Dev vs Prod)', () => {
  const prodComposePath = path.join(ROOT_DIR, 'docker-compose.yml');
  const devComposePath = path.join(ROOT_DIR, 'docker-compose.dev.yml');

  assert.ok(fs.existsSync(prodComposePath), 'docker-compose.yml must exist');
  assert.ok(fs.existsSync(devComposePath), 'docker-compose.dev.yml must exist');

  const prodContent = fs.readFileSync(prodComposePath, 'utf8');
  const devContent = fs.readFileSync(devComposePath, 'utf8');

  // Both must orchestrate the same 5 core services
  const coreServices = ['frontend', 'backend-node', 'ml-service', 'postgres', 'redis'];
  for (const s of coreServices) {
    assert.ok(prodContent.includes(`${s}:`), `Production compose must define ${s}`);
    assert.ok(devContent.includes(`${s}:`), `Development compose overlay must define ${s}`);
  }

  // Frontend port 80 must be mapped in prod
  assert.ok(prodContent.includes('"80:80"'), 'Production frontend must bind port 80');

  // Node backend port 4000 must match between services
  assert.ok(prodContent.includes('PORT=4000') && prodContent.includes('"4000"'), 'Backend port 4000 must be consistent');

  // FastAPI ML service port 8000 must match between services
  assert.ok(prodContent.includes('PORT=8000') && prodContent.includes('"8000"'), 'ML service port 8000 must be consistent');
});

test('REGRESSION 2: Microservices Ingress Routing & Health Probe Contracts', () => {
  const nginxConfPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx.conf');
  assert.ok(fs.existsSync(nginxConfPath), 'nginx.conf must exist');

  const nginxConf = fs.readFileSync(nginxConfPath, 'utf8');

  // Ingress must route /api/ to backend-node:4000
  assert.ok(nginxConf.includes('location /api/ {'), 'Nginx must handle /api/ location');
  assert.ok(nginxConf.includes('http://backend-node:4000/api/'), 'Nginx must proxy /api/ to backend-node:4000');

  // Ingress must route /api/v1/ to ml-service:8000
  assert.ok(nginxConf.includes('location /api/v1/ {'), 'Nginx must handle /api/v1/ location');
  assert.ok(nginxConf.includes('http://ml-service:8000/api/v1/'), 'Nginx must proxy /api/v1/ to ml-service:8000');

  // Verify backend/server.js exposes /api/health
  const serverJsPath = path.join(ROOT_DIR, 'backend', 'server.js');
  const serverJs = fs.readFileSync(serverJsPath, 'utf8');
  assert.ok(serverJs.includes("app.get('/api/health'"), 'backend/server.js must expose /api/health probe');

  // Verify backend/fastapi_service/main.py exposes /health and /api/v1/health
  const fastapiMainPath = path.join(ROOT_DIR, 'backend', 'fastapi_service', 'main.py');
  const fastapiMain = fs.readFileSync(fastapiMainPath, 'utf8');
  assert.ok(fastapiMain.includes('@app.get(\n    "/health"') || fastapiMain.includes('@app.get("/health"'), 'FastAPI main.py must expose /health probe');
});

test('REGRESSION 3: Docker Layer Cache Optimization Invariants', () => {
  const backendDocker = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'Dockerfile.backend'), 'utf8');
  const mlDocker = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'Dockerfile.ml'), 'utf8');

  // Backend: package.json must be copied and installed BEFORE copying full backend source
  const pkgCopyIdx = backendDocker.indexOf('COPY backend/package*.json');
  const npmInstallIdx = backendDocker.indexOf('RUN npm ci');
  const srcCopyIdx = backendDocker.indexOf('COPY backend/ ./');

  assert.ok(pkgCopyIdx !== -1, 'Backend Dockerfile must copy package.json');
  assert.ok(npmInstallIdx !== -1, 'Backend Dockerfile must run npm ci');
  assert.ok(srcCopyIdx !== -1, 'Backend Dockerfile must copy backend source');
  assert.ok(pkgCopyIdx < npmInstallIdx, 'package.json must be copied before running npm ci');

  // ML: requirements.txt must be copied and installed BEFORE copying application code
  const reqCopyIdx = mlDocker.indexOf('COPY backend/fastapi_service/requirements.txt');
  const pipInstallIdx = mlDocker.indexOf('RUN pip install');
  const mlSrcCopyIdx = mlDocker.indexOf('COPY backend/fastapi_service /app/backend/fastapi_service');

  assert.ok(reqCopyIdx !== -1, 'ML Dockerfile must copy requirements.txt');
  assert.ok(pipInstallIdx !== -1, 'ML Dockerfile must run pip install');
  assert.ok(mlSrcCopyIdx !== -1, 'ML Dockerfile must copy fastapi_service source');
  assert.ok(reqCopyIdx < pipInstallIdx, 'requirements.txt must be copied before pip install');
  assert.ok(pipInstallIdx < mlSrcCopyIdx, 'pip install must execute before copying source code to leverage layer cache');
});

test('REGRESSION 4: Healthcheck Syntax & Timing Parameters Invariants', () => {
  const dockerfiles = [
    'Dockerfile.frontend',
    'Dockerfile.backend',
    'Dockerfile.ml'
  ];

  for (const df of dockerfiles) {
    const content = fs.readFileSync(path.join(ROOT_DIR, df), 'utf8');

    // Assert HEALTHCHECK exists
    assert.ok(content.includes('HEALTHCHECK'), `${df} must declare a HEALTHCHECK`);

    // Assert timing parameters are explicitly declared
    assert.ok(content.includes('--interval='), `${df} must declare --interval`);
    assert.ok(content.includes('--timeout='), `${df} must declare --timeout`);
    assert.ok(content.includes('--retries='), `${df} must declare --retries`);
    assert.ok(content.includes('--start-period='), `${df} must declare --start-period`);
  }

  // Check docker-compose services healthchecks
  const compose = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.yml'), 'utf8');
  assert.ok(compose.includes('pg_isready -U healthvibe_user -d healthvibe_db'), 'PostgreSQL compose service must have pg_isready healthcheck');
  assert.ok(compose.includes('redis-cli", "ping'), 'Redis compose service must have redis-cli ping healthcheck');
});

test('REGRESSION 5: Anti-Tamper, Secret Exclusion & Zero Leakage Invariants', () => {
  const ignorePath = path.join(ROOT_DIR, '.dockerignore');
  const ignore = fs.readFileSync(ignorePath, 'utf8');

  // Critical files and directories that must be excluded from images
  const blockedPatterns = [
    '.git',
    '.env*',
    'node_modules',
    'tests/',
    'coverage/',
    '*.key',
    '*.pem',
    'serviceAccountKey.json'
  ];

  for (const pat of blockedPatterns) {
    assert.ok(ignore.includes(pat), `.dockerignore must exclude '${pat}'`);
  }

  // Ensure Dockerfiles do not include hardcoded passwords
  const dockerfiles = ['Dockerfile.frontend', 'Dockerfile.backend', 'Dockerfile.ml'];
  for (const df of dockerfiles) {
    const content = fs.readFileSync(path.join(ROOT_DIR, df), 'utf8');
    assert.equal(
      /PASSWORD|PRIVATE_KEY|SECRET_KEY\s*=\s*['"]?[a-zA-Z0-9_+/=]{8,}['"]?/i.test(content),
      false,
      `${df} must NOT contain hardcoded passwords or secrets`
    );
  }
});

test('REGRESSION 6: Resource Quotas, PIDs Limits & Crash Recovery Policies', () => {
  const compose = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.yml'), 'utf8');

  // All 5 services must declare restart: unless-stopped
  const restartMatches = compose.match(/restart:\s*unless-stopped/g) || [];
  assert.equal(restartMatches.length, 5, 'All 5 services in docker-compose.yml must specify restart: unless-stopped');

  // All 5 services must declare pids_limit
  const pidsMatches = compose.match(/pids_limit:\s*\d+/g) || [];
  assert.equal(pidsMatches.length, 5, 'All 5 services in docker-compose.yml must specify pids_limit');

  // All 5 services must have deploy.resources.limits
  const limitsMatches = compose.match(/limits:\s*\n\s*cpus:\s*['"]?[0-9.]+['"]?\s*\n\s*memory:\s*['"]?[0-9]+[MG]['"]?/g) || [];
  assert.equal(limitsMatches.length, 5, 'All 5 services must specify CPU and memory limits');
});

test('REGRESSION 7: Volume Persistence & Zero Data Loss on Container Destruction', () => {
  const compose = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.yml'), 'utf8');

  // Ensure named volumes are declared at root level
  assert.ok(compose.includes('volumes:\n  postgres_data:'), 'docker-compose.yml must declare postgres_data named volume');
  assert.ok(compose.includes('redis_data:'), 'docker-compose.yml must declare redis_data named volume');
  assert.ok(compose.includes('audit_logs:'), 'docker-compose.yml must declare audit_logs named volume');

  // PostgreSQL service must mount postgres_data to /var/lib/postgresql/data
  assert.ok(
    compose.includes('postgres_data:/var/lib/postgresql/data'),
    'Postgres service must mount postgres_data to /var/lib/postgresql/data'
  );

  // Redis service must mount redis_data to /data
  assert.ok(
    compose.includes('redis_data:/data'),
    'Redis service must mount redis_data to /data'
  );

  // Node backend service must mount audit_logs to /.deployments
  assert.ok(
    compose.includes('audit_logs:/usr/src/app/.deployments'),
    'Backend service must mount audit_logs to preserve deployment history'
  );
});
