FROM node:22-slim

WORKDIR /app

COPY package*.json ./
COPY server/package*.json ./server/
COPY web/package*.json ./web/
RUN npm install

COPY . .
RUN npm run build

RUN mkdir -p /data

EXPOSE 3000
CMD ["npm", "start"]
