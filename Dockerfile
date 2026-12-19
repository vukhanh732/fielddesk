FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
FROM base AS desk
WORKDIR /desk
COPY operations/package*.json ./
COPY operations/prisma prisma
RUN npm ci
COPY operations .
RUN npm run build
FROM base AS ui
WORKDIR /ui
COPY security/web/package*.json ./
RUN npm ci
COPY security/web .
RUN npm run build
FROM base
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-15 python3-venv && rm -rf /var/lib/apt/lists/*
ENV PATH="/opt/venv/bin:/usr/lib/postgresql/15/bin:${PATH}" NODE_ENV=production
WORKDIR /srv
COPY security/api/requirements.txt .
RUN python3 -m venv /opt/venv && pip install --no-cache-dir -r requirements.txt
COPY security/api api
COPY --from=ui /ui/dist web/dist
COPY --from=desk --chown=node:node /desk/.next/standalone ./desk
COPY --from=desk /desk/.next/static desk/.next/static
COPY --from=desk /desk/public desk/public
COPY --from=desk /desk/node_modules/.prisma desk/node_modules/.prisma
COPY operations/prisma/migrations migrations
COPY demo.sh .
USER node
CMD ["bash","demo.sh"]
