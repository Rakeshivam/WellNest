FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY packages/validation/package.json packages/validation/
COPY wellnest-be/package.json wellnest-be/
RUN pnpm install --filter @wellnest/be... --frozen-lockfile || pnpm install --filter @wellnest/be...

COPY packages/validation packages/validation
COPY wellnest-be wellnest-be
RUN pnpm --filter @wellnest/validation build && pnpm --filter @wellnest/be build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
USER node
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/packages/validation/dist ./packages/validation/dist
COPY --from=base /app/packages/validation/package.json ./packages/validation/
COPY --from=base /app/wellnest-be/dist ./wellnest-be/dist
COPY --from=base /app/wellnest-be/package.json ./wellnest-be/

EXPOSE 4000
CMD ["node", "wellnest-be/dist/main.js"]
