FROM node:20-alpine

# Build dependencies for better-sqlite3 and bcrypt
RUN apk add --no-cache python3 make g++

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV TZ=Asia/Kolkata
EXPOSE 3000

CMD ["node", "src/server.js"]