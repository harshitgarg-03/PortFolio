# syntax=docker/dockerfile:1
FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci


FROM dependencies AS build
COPY index.html vite.config.ts postcss.config.mjs ./
COPY src ./src
RUN --mount=type=secret,id=vite_env,target=/app/.env.production npm run build

FROM nginx:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
