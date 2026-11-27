FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 5000
CMD ["sh", "-c", "if [ \"$DEMO_MODE\" = \"true\" ]; then node seed.js || exit 1; fi; exec node server.js"]
