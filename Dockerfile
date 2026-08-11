FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY . .

RUN npm install -g corepack@latest \
  && corepack enable \
  && pnpm install --frozen-lockfile \
  && pnpm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=build /app/server/logo_globo.png ./dist/logo_globo.png
COPY --from=build /app/server/logo_sportv.png ./dist/logo_sportv.png
COPY --from=build /app/server/logo_premiere.png ./dist/logo_premiere.png

EXPOSE 3000

CMD ["node", "dist/index.js"]
