FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --chown=node:node .output/ .output/
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
