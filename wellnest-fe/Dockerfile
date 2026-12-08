FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY packages/validation/package.json packages/validation/
COPY wellnest-fe/package.json wellnest-fe/
RUN pnpm install --filter @wellnest/fe... --frozen-lockfile || pnpm install --filter @wellnest/fe...

COPY packages packages
COPY wellnest-fe wellnest-fe
ENV NEXT_STANDALONE=true
RUN pnpm --filter @wellnest/fe... build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
USER node
COPY --from=base /app/wellnest-fe/.next/standalone ./
COPY --from=base /app/wellnest-fe/.next/static ./wellnest-fe/.next/static

EXPOSE 3000
CMD ["node", "wellnest-fe/server.js"]
