FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends iputils-ping python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js collector-worker.js openapi.json ./
COPY src ./src
RUN mkdir -p /data && chown -R node:node /app /data
ENV PORT=5001
ENV DATABASE_PATH=/data/system-monitor.db
ENV COLLECT_INTERVAL_MS=5000
ENV NODE_ENV=production
USER node
EXPOSE 5001
CMD ["npm", "start"]
