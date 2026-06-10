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

# Install the MongoDB MCP server globally (pinned) so it's launched via a stable
# `node <dist/index.js>` path instead of npx — npx's per-invocation cache can
# ship partially-extracted packages that fail to start. The backend's
# mongo_mcp._resolve_server_command() prefers MONGODB_MCP_SERVER_JS.
RUN npm install -g mongodb-mcp-server@1.12.0
ENV MONGODB_MCP_SERVER_JS=/usr/lib/node_modules/mongodb-mcp-server/dist/index.js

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
