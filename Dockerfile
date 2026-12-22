FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATA_DIR=/app/server/data
ENV UPLOADS_DIR=/app/server/uploads
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/public ./public
RUN mkdir -p /app/server/data /app/server/uploads
VOLUME ["/app/server/data", "/app/server/uploads"]
EXPOSE 3001
CMD ["node", "dist-server/index.js"]
