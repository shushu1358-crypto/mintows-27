FROM --platform=linux/amd64 debian:bookworm
ENV DEBIAN_FRONTEND=noninteractive
RUN dpkg --add-architecture i386 && apt-get update && apt-get install -y --no-install-recommends \
    nodejs npm wine wine64 wine32:i386 xvfb x11vnc novnc websockify xterm dbus-x11 \
    ca-certificates fonts-liberation timeout && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 worker && mkdir -p /run/mintows /home/worker/.wine64 && chown -R worker:worker /run/mintows /home/worker
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
COPY entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh
USER worker
ENV PORT=10000 HOME=/home/worker DISPLAY=:99
EXPOSE 10000 6080
ENTRYPOINT ["/entrypoint.sh"]
