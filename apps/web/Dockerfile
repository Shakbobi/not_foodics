# ─── Build stage ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

RUN npm install -g pnpm

WORKDIR /app

# Copy workspace config (cache layer)
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json        ./apps/web/

RUN pnpm install --no-frozen-lockfile

# Copy source
COPY packages/shared/ ./packages/shared/
COPY apps/web/        ./apps/web/

# Vite resolves @foodics/shared directly from TS source via alias — no pre-build needed

# Build React app (Vite)
RUN pnpm --filter @foodics/web build

# ─── Serve with nginx ─────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

# Copy built static files
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

# Copy nginx configuration
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
