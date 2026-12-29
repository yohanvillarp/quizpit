FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app
RUN npm install -g turbo
COPY . .
RUN turbo prune cliente-web --docker

FROM base AS installer
WORKDIR /app
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=builder /app/out/full/ .
ARG VITE_API_URL="http://localhost:3000/api"
ARG VITE_ENGINE_URL="http://localhost:3002/api"
ARG VITE_ENGINE_WS_URL="http://localhost:3002"
ARG VITE_AZURE_BLOB_URL=""
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_ENGINE_URL=$VITE_ENGINE_URL
ENV VITE_ENGINE_WS_URL=$VITE_ENGINE_WS_URL
ENV VITE_AZURE_BLOB_URL=$VITE_AZURE_BLOB_URL
RUN pnpm turbo run build --filter=cliente-web...

FROM nginx:alpine AS runner
COPY --from=installer /app/apps/cliente-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=installer /app/apps/cliente-web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
