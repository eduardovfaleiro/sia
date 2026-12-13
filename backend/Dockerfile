# Imagem da API. Sem etapa de build: o Node roda os .ts direto (type stripping), como em desenvolvimento.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Dependências primeiro: enquanto package*.json não mudar, o Docker reaproveita esta camada do cache.
COPY package.json package-lock.json ./
# O cache do npm fica fora da imagem e é reaproveitado entre builds: nada é baixado de novo à toa.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

COPY src ./src
COPY drizzle ./drizzle

# Não roda como root dentro do container.
USER node
EXPOSE 3333
CMD ["node", "src/server.ts"]
