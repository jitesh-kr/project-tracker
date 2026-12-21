FROM node:20-bookworm-slim

# Build dependencies for better-sqlite3 and bcrypt
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm install --no-save better-sqlite3@11.8.1

COPY src ./src
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV TZ=Asia/Kolkata
EXPOSE 3000

CMD ["node", "src/server.js"]
