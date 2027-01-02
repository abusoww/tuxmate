# Stage 1: Build static export on native build host architecture
FROM --platform=$BUILDPLATFORM node:26-alpine AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && rm -f /app/out/_headers

# Stage 2: Serve static files with non-root nginx
FROM nginxinc/nginx-unprivileged:alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /app/out /usr/share/nginx/html
RUN nginx -t

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
