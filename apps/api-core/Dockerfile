FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app
RUN npm install -g turbo
COPY . .
RUN turbo prune api-core --docker

FROM base AS installer
WORKDIR /app
RUN apk add --no-cache openssl
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/apps/api-core/prisma ./apps/api-core/prisma
RUN pnpm install --frozen-lockfile

COPY --from=builder /app/out/full/ .
RUN pnpm --filter api-core exec prisma generate
RUN pnpm turbo run build --filter=api-core...

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=installer /app ./
WORKDIR /app/apps/api-core

EXPOSE 3000
CMD ["node", "dist/src/main"]
