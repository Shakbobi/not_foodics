FROM node:20-alpine

# Prisma's query engine requires OpenSSL
RUN apk add --no-cache openssl

RUN npm install -g pnpm

WORKDIR /app

# Copy workspace manifests first (layer-cache dependencies)
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json        ./apps/api/

# Install all dependencies (dev included — needed for tsc + prisma CLI)
RUN pnpm install --no-frozen-lockfile

# Copy source
COPY packages/shared/ ./packages/shared/
COPY apps/api/        ./apps/api/

# Build shared types
RUN pnpm --filter @foodics/shared build

# Generate Prisma client
RUN pnpm --filter @foodics/api exec prisma generate

# Compile API TypeScript → dist/
RUN pnpm --filter @foodics/api build

EXPOSE 4000

COPY apps/api/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
