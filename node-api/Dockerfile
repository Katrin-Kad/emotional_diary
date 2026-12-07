FROM node:20-alpine
WORKDIR /app
COPY node-api/package*.json ./
RUN npm install --only=production
COPY node-api/src ./src
COPY node-api/migrations ./migrations
COPY frontend/package.json /frontend/package.json
COPY frontend/app/shared/helpers/emotions.js /frontend/app/shared/helpers/emotions.js
EXPOSE 3000
CMD ["sh", "-c", "npm run migrate && exec node src/server.js"]
