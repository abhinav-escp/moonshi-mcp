FROM node:22-alpine
WORKDIR /app
COPY package.json server.json LICENSE README.md ./
COPY bin ./bin
COPY skills ./skills
ENTRYPOINT ["node", "/app/bin/moonshi-mcp.mjs"]
