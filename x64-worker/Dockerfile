FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN dpkg --add-architecture amd64 && apt-get update && apt-get install -y --no-install-recommends \
    nodejs npm wine wine64 xvfb xauth ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
RUN useradd --create-home --uid 10001 worker && mkdir -p /tmp/mintows-home && chown -R worker:worker /app /tmp/mintows-home
USER worker
ENV PORT=10000 HOME=/tmp/mintows-home DISPLAY=:99
EXPOSE 10000
CMD ["sh","-c","Xvfb :99 -screen 0 1280x800x24 -nolisten tcp & exec node server/index.js"]
