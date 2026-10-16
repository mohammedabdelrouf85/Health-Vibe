/**
 * Test Suite: Docker Containerization Engineering & Production Architecture
 *
 * Verifies:
 * 1. Presence and integrity of all multi-stage Dockerfiles (Frontend, Node API, FastAPI ML).
 * 2. Non-root user execution enforcement (USER nginx, USER node, USER appuser).
 * 3. Healthcheck declarations across all services.
 * 4. Nginx reverse proxy configuration and security headers.
 * 5. Strict .dockerignore exclusions preventing secret and credential leaks.
 * 6. docker-compose.yml microservices orchestration, network isolation, and resource quotas.
 * 7. Programmatic execution of scripts/docker-build-validate.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  validateDockerfile,
  validateDockerignore,
  validateDockerCompose,
  runValidation,
  REQUIRED_DOCKERFILES
} = require('../scripts/docker-build-validate');

test('Docker Engineering: All required Dockerfiles exist and implement multi-stage builds', () => {
  for (const dockerfile of REQUIRED_DOCKERFILES) {
    const res = validateDockerfile(dockerfile);
    assert.equal(res.exists, true, `Dockerfile ${dockerfile} must exist`);
    assert.equal(res.isMultiStage, true, `Dockerfile ${dockerfile} must implement multi-stage build`);
    assert.equal(res.hasNonRootUser, true, `Dockerfile ${dockerfile} must execute as non-root user`);
    assert.ok(res.user, `Dockerfile ${dockerfile} must have a valid non-root user assigned`);
    assert.notEqual(res.user, 'root', `Dockerfile ${dockerfile} must not run as root`);
    assert.equal(res.hasHealthcheck, true, `Dockerfile ${dockerfile} must define a HEALTHCHECK probe`);
    assert.equal(res.usesCopyInsteadOfAdd, true, `Dockerfile ${dockerfile} must use COPY instead of ADD`);
    assert.equal(res.hasExposedSecrets, false, `Dockerfile ${dockerfile} must not contain hardcoded secrets`);
    assert.equal(res.errors.length, 0, `Dockerfile ${dockerfile} must have zero validation errors`);
  }
});

test('Docker Engineering: Specific non-root user mappings are strictly enforced', () => {
  // Frontend must run as nginx
  const frontendRes = validateDockerfile('deployments/docker/Dockerfile.frontend');
  assert.equal(frontendRes.user, 'nginx');

  // Backend Node must run as node
  const backendRes = validateDockerfile('deployments/docker/Dockerfile.backend');
  assert.equal(backendRes.user, 'node');

  // ML FastAPI Service must run as unprivileged appuser
  const mlRes = validateDockerfile('deployments/docker/Dockerfile.ml');
  assert.equal(mlRes.user, 'appuser');
});

test('Docker Engineering: Nginx reverse proxy configuration implements security headers and routing', () => {
  const confPath = path.join(__dirname, '..', 'deployments', 'docker', 'nginx.conf');
  assert.ok(fs.existsSync(confPath), 'deployments/docker/nginx.conf must exist');

  const conf = fs.readFileSync(confPath, 'utf8');

  // Security Headers
  assert.ok(conf.includes('X-Content-Type-Options "nosniff"'), 'nginx.conf must enforce X-Content-Type-Options');
  assert.ok(conf.includes('X-Frame-Options "SAMEORIGIN"'), 'nginx.conf must enforce X-Frame-Options');
  assert.ok(conf.includes('Content-Security-Policy'), 'nginx.conf must enforce Content-Security-Policy');

  // Reverse Proxy Routing
  assert.ok(conf.includes('location /api/v1/'), 'nginx.conf must route /api/v1/ to ML service');
  assert.ok(conf.includes('http://ml-service:8000/api/v1/'), 'nginx.conf must proxy to ml-service on port 8000');
  assert.ok(conf.includes('location /api/'), 'nginx.conf must route /api/ to backend-node');
  assert.ok(conf.includes('http://backend-node:4000/api/'), 'nginx.conf must proxy to backend-node on port 4000');
  assert.ok(conf.includes('location = /health'), 'nginx.conf must expose /health gateway probe');
});

test('Docker Engineering: .dockerignore strictly excludes credentials, secrets, and tests', () => {
  const res = validateDockerignore();
  assert.equal(res.exists, true, '.dockerignore must exist');
  assert.equal(res.excludesGit, true, '.dockerignore must exclude .git');
  assert.equal(res.excludesEnv, true, '.dockerignore must exclude .env*');
  assert.equal(res.excludesNodeModules, true, '.dockerignore must exclude node_modules');
  assert.equal(res.excludesKeys, true, '.dockerignore must exclude cryptographic keys');
  assert.equal(res.excludesTests, true, '.dockerignore must exclude tests directory');
  assert.equal(res.errors.length, 0, '.dockerignore must pass with zero errors');
});

test('Docker Engineering: docker-compose.yml defines 5 microservices, network isolation, and resource limits', () => {
  const res = validateDockerCompose();
  assert.equal(res.exists, true, 'docker-compose.yml must exist');
  assert.equal(res.servicesCount, 5, 'docker-compose.yml must define 5 services (frontend, backend-node, ml-service, postgres, redis)');
  assert.equal(res.hasFrontend, true, 'docker-compose.yml must define frontend service');
  assert.equal(res.hasBackendNode, true, 'docker-compose.yml must define backend-node service');
  assert.equal(res.hasMlService, true, 'docker-compose.yml must define ml-service');
  assert.equal(res.hasPostgres, true, 'docker-compose.yml must define postgres');
  assert.equal(res.hasRedis, true, 'docker-compose.yml must define redis');
  assert.equal(res.hasInternalNetwork, true, 'docker-compose.yml must define isolated internal network');
  assert.equal(res.hasResourceLimits, true, 'docker-compose.yml must define resource limits for CPU and memory');
  assert.equal(res.errors.length, 0, 'docker-compose.yml must have zero validation errors');

  // Verify docker-compose.dev.yml exists
  const devComposePath = path.join(__dirname, '..', 'docker-compose.dev.yml');
  assert.ok(fs.existsSync(devComposePath), 'docker-compose.dev.yml must exist for local development');
});

test('Docker Engineering: Automated validator script executes and reports 100% pass', () => {
  const pass = runValidation();
  assert.equal(pass, true, 'runValidation() must return true');
});
