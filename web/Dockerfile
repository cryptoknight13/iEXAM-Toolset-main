# syntax=docker/dockerfile:1.6
#
# Web image: builds the Vite SPA, serves it from nginx, and proxies /api
# to the api service over the docker-compose network.

# ────────────────────────────── stage 1 ──────────────────────────────
FROM node:20-alpine AS web-builder

WORKDIR /web

# Cache npm install layer.
COPY package.json package-lock.json ./
RUN npm ci

# Build.
COPY . .
RUN npm run build

# ────────────────────────────── stage 2 ──────────────────────────────
FROM nginx:1.27-alpine AS runtime

COPY --from=web-builder /web/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
