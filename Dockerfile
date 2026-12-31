# Clam on a server. See docs/hosting.md before you use this.
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY tsconfig.json ./
COPY src ./src
# The saved disk is mounted at /data by the host. Railway refuses a VOLUME line here and mounts its
# disk as root, so Clam runs as root in its own container.
ENV CLAM_HOSTED=1 CLAM_DATA=/data
EXPOSE 8080
CMD ["node", "node_modules/tsx/dist/cli.mjs", "src/main.ts"]
