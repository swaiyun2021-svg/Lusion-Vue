FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NUXT_APP_BASE_URL=/lusion/
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --from=build --chown=node:node /app/.output/public/ ./.output/public/
COPY --from=build --chown=node:node /app/.output/server/ ./.output/server/
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
