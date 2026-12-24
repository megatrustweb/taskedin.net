# syntax=docker/dockerfile:1.7
ARG NODE_IMAGE=node:22.23.2-bookworm-slim@sha256:83f487e0a63425e5b4d146fb5e5be574bcbe1b7b843d3ebafdd95eaf7767a7e5

FROM ${NODE_IMAGE} AS native-build
ENV DEBIAN_FRONTEND=noninteractive
ARG LIBVIPS_VERSION=8.18.8
COPY infrastructure/self-hosted/build-native.sh /usr/local/bin/build-native.sh
RUN bash /usr/local/bin/build-native.sh

FROM native-build AS build
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_API_BASE_URL=/api/v1 \
    API_INTERNAL_BASE_URL=http://api:4000/api/v1 \
    API_PROXY_TARGET=http://api:4000 \
    SHARP_FORCE_GLOBAL_LIBVIPS=1 \
    npm_config_build_from_source=true \
    COREPACK_HOME=/opt/corepack \
    NODE_PATH=/opt/taskedin-native-tools/node_modules \
    PATH=/opt/taskedin-native-tools/node_modules/.bin:$PATH \
    npm_config_node_gyp=/opt/taskedin-native-tools/node_modules/node-gyp/bin/node-gyp.js
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate && \
    npm install --prefix /opt/taskedin-native-tools node-gyp@11.5.0 node-addon-api@8.5.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig*.json eslint.config.* ./
COPY apps ./apps
COPY packages ./packages
COPY infrastructure/scripts/same-origin-proxy-config.mjs infrastructure/scripts/build-public-style-assets.mjs infrastructure/scripts/run-next-with-root-env.mjs infrastructure/scripts/root-environment-path.mjs infrastructure/scripts/next-security-headers.mjs ./infrastructure/scripts/
COPY infrastructure/self-hosted ./infrastructure/self-hosted
RUN pnpm install --frozen-lockfile && \
    pnpm --filter @taskedin/database prisma:generate && \
    find node_modules/.pnpm -type d -path '*/node_modules/node-addon-api' -prune -exec rm -rf '{}' + && \
    node infrastructure/self-hosted/verify-native-build-tools.mjs && \
    node infrastructure/self-hosted/build-sharp-from-source.mjs && \
    pnpm --recursive rebuild argon2 && \
    node infrastructure/self-hosted/runtime-probe.mjs
# Leave empty for the API-backed upload path. Only a public, read-only HTTPS base goes here.
ARG MEDIA_PROXY_TARGET=
RUN node infrastructure/self-hosted/check-media-build-target.mjs && \
    pnpm --filter @taskedin/public-website build && \
    pnpm --filter @taskedin/admin-dashboard build

FROM ${NODE_IMAGE} AS runtime-base
ENV NODE_ENV=production \
    APP_ENV=staging \
    NEXT_TELEMETRY_DISABLED=1 \
    COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_NETWORK=0 \
    LD_LIBRARY_PATH=/usr/local/lib/x86_64-linux-gnu:/usr/local/lib
RUN apt-get update && apt-get install --yes --no-install-recommends \
    ca-certificates openssl libglib2.0-0 libexpat1 libjpeg62-turbo libpng16-16 \
    libwebp7 libwebpmux3 libwebpdemux2 libtiff6 libaom3 libde265-0 libx265-199 liblcms2-2 \
    libexif12 libarchive13 librsvg2-2 && \
    rm -rf /var/lib/apt/lists/* && mkdir -p /workspace /var/lib/taskedin/media && \
    chown -R 1000:1000 /workspace /var/lib/taskedin
COPY --from=native-build /usr/local/lib/ /usr/local/lib/
COPY --from=build /opt/corepack/ /opt/corepack/
RUN ldconfig
COPY --from=build --chown=1000:1000 /workspace /workspace
WORKDIR /workspace
USER 1000:1000

FROM runtime-base AS public
ENV PORT=3000
EXPOSE 3000
CMD ["corepack", "pnpm", "--filter", "@taskedin/public-website", "start"]

FROM runtime-base AS admin
ENV PORT=3001
EXPOSE 3001
CMD ["corepack", "pnpm", "--filter", "@taskedin/admin-dashboard", "start"]

FROM runtime-base AS api
ENV PORT=4000
EXPOSE 4000
CMD ["corepack", "pnpm", "--filter", "@taskedin/backend-api", "start"]

FROM runtime-base AS worker
CMD ["corepack", "pnpm", "--filter", "@taskedin/background-worker", "start"]

FROM runtime-base AS bootstrap
