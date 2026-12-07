FROM node:22-alpine
WORKDIR /app
COPY server.cjs buildr-auth.cjs ./
COPY dist/index.html ./dist/index.html
USER node
CMD ["node", "server.cjs"]
