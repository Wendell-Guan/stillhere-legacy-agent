# ── Stage 1: Python + Node.js base ───────────────────────────────────────────
FROM python:3.12-slim

# Install Node.js 20 LTS (needed for npx mongodb-mcp-server)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    gnupg \
 && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && apt-get clean \
 && rm -rf /var/lib/apt/lists/*

# Pre-cache the mongodb-mcp-server package so first request isn't slow
RUN npx --yes mongodb-mcp-server --version 2>/dev/null || true

# ── Stage 2: Install Python dependencies ─────────────────────────────────────
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ── Stage 3: Copy application code ───────────────────────────────────────────
COPY app/ ./app/

# ── Runtime ──────────────────────────────────────────────────────────────────
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV APP_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]
