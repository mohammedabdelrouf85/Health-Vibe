# =============================================================================
# Stage 1: Python Wheel Builder & Virtual Environment
# =============================================================================
FROM python:3.11-slim AS builder

WORKDIR /build

# Install build dependencies for compiled extensions
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Create isolated Python virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install python dependencies with layer cache optimization
COPY backend/fastapi_service/requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# =============================================================================
# Stage 2: Hardened Python/FastAPI Machine Learning Inference Container
# =============================================================================
FROM python:3.11-slim AS runner

LABEL maintainer="Health Vibe AI Engineering Team <security@healthvibe.ai>" \
      org.opencontainers.image.title="Health Vibe FastAPI Clinical ML Service" \
      org.opencontainers.image.description="Multi-stage production container for Python FastAPI & Clinical Decision Support ML Engine" \
      org.opencontainers.image.version="1.0.0"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH" \
    PORT=8000

WORKDIR /app

# Install runtime curl for reliable health checking
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged system user without login shell (Least Privilege)
RUN groupadd -g 10001 appgroup \
    && useradd -u 10001 -g appgroup -s /sbin/nologin -M appuser

# Copy virtual environment from builder stage
COPY --from=builder /opt/venv /opt/venv

# Copy FastAPI application and clinical schemas
COPY backend/fastapi_service /app/backend/fastapi_service
COPY backend/data /app/backend/data
COPY dataset /app/dataset
COPY evaluation /app/evaluation

# Set ownership to unprivileged user
RUN chown -R appuser:appgroup /app

# Switch to non-root user (UID 10001)
USER appuser

# Expose FastAPI / ML inference port
EXPOSE 8000

# Automated Healthcheck Probe
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://127.0.0.1:8000/health || exit 1

# Launch production ASGI server
CMD ["uvicorn", "backend.fastapi_service.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--proxy-headers"]
