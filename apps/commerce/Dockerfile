FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@10 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/pricing/package.json packages/pricing/
COPY packages/integrations/package.json packages/integrations/
COPY packages/garment-engine/package.json packages/garment-engine/
COPY apps/commerce/package.json apps/commerce/

RUN pnpm install --frozen-lockfile --filter @ascent/commerce... --ignore-scripts

COPY packages/pricing packages/pricing
COPY packages/integrations packages/integrations
COPY packages/garment-engine packages/garment-engine
COPY infrastructure/database infrastructure/database
COPY apps/commerce apps/commerce

WORKDIR /app/apps/commerce
# The server runs from this folder and looks for the admin pages in ./public/admin.
RUN pnpm run build && cp -r .medusa/server/public ./public

EXPOSE 9000
CMD ["pnpm", "run", "start"]
