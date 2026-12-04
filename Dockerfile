FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun scripts/decode-assets.mjs
ENV NODE_ENV=production
EXPOSE 3000
CMD ["bun", "server.ts"]
