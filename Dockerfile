FROM node:22-alpine
WORKDIR /app
COPY server.cjs ./
COPY docs/index.html ./docs/index.html
USER node
CMD ["node", "server.cjs"]
