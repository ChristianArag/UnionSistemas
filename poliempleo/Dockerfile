# syntax=docker/dockerfile:1
# PoliEmpleo (UnionSistemas): Next.js standalone + SQLite nativo de Node 22 en /database/union_sistemas.db
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_PRACTICAS_URL=http://localhost:3002
ARG NEXT_PUBLIC_PORTAL_URL=http://localhost:3000
ENV NEXT_PUBLIC_PRACTICAS_URL=$NEXT_PUBLIC_PRACTICAS_URL
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001 \
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/data \
    DB_FILE=/database/union_sistemas.db \
    NODE_NO_WARNINGS=1
RUN mkdir -p /data /database && chown node:node /data && chmod 0777 /database
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
VOLUME ["/data"]
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
