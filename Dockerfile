# FROM node:20-alpine AS frontend_build
# WORKDIR /frontend
# COPY Frontend/package.json Frontend/package-lock.json ./
# RUN npm ci
# COPY Frontend/ ./
# RUN npm run build

# FROM python:3.12-slim
# WORKDIR /app

# # needed because main.py runs reset_metrics.sh using bash
# RUN apt-get update && apt-get install -y --no-install-recommends bash && rm -rf /var/lib/apt/lists/*

# RUN mkdir -p /app/Logs

# COPY requirements.txt .
# RUN pip install --no-cache-dir -r requirements.txt

# COPY . .

# # Put frontend build exactly where FastAPI expects it: BASE_DIR/Frontend/build
# COPY --from=frontend_build /frontend/build /app/Frontend/build

# RUN sed -i 's/\r//' reset_metrics.sh
# RUN chmod +x reset_metrics.sh
# EXPOSE 8000
# CMD ["python", "-m", "uvicorn", "Server.main:app", "--host", "0.0.0.0", "--port", "8000"]

FROM python:3.11-slim
WORKDIR /app

# ── Install Node.js ──────────────────────────────────────────────────────────
RUN apt-get update && \
    apt-get install -y nodejs npm bash && \
    rm -rf /var/lib/apt/lists/*

# ── Frontend: install deps & build ──────────────────────────────────────────
COPY Frontend/package*.json ./Frontend/
RUN cd Frontend && npm install

COPY Frontend/ ./Frontend/
RUN cd Frontend && npm run build

# ── Python dependencies ──────────────────────────────────────────────────────
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ── Copy all source (preserve structure exactly) ─────────────────────────────
COPY Backend/ ./Backend/
COPY Server/  ./Server/

# ── Runtime directories & files (mirrors start.sh) ───────────────────────────
RUN mkdir -p Logs && touch Logs/log.txt && \
    mkdir -p Backend/pages/data

# ── Skip browser auto-open inside container ───────────────────────────────────
ENV DOCKER_ENV=1

EXPOSE 8000
CMD ["uvicorn", "Server.main:app", "--host", "0.0.0.0", "--port", "8000"]