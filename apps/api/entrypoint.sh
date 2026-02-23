#!/bin/sh
set -e

echo "🗄️  Syncing database schema..."
cd /app && pnpm --filter @foodics/api exec prisma db push

echo "🌱 Seeding database..."
node /app/apps/api/dist/prisma/seed.js

echo "🚀 Starting Foodics API server..."
exec node /app/apps/api/dist/index.js
