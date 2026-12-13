FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

COPY src ./src
COPY drizzle ./drizzle

USER node
EXPOSE 3333
CMD ["node", "src/server.ts"]
