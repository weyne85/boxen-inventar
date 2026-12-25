FROM node:24-alpine
WORKDIR /app
COPY package.json index.html styles.css manifest.webmanifest sw.js ./
COPY js ./js
COPY vendor ./vendor
COPY icons ./icons
COPY server ./server
ENV DATA_DIR=/data PORT=3000
USER node
EXPOSE 3000
CMD ["node", "server/server.js"]
