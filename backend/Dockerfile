# TireFlow production container (backend + static frontend)
FROM node:20-alpine

# Install backend deps
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Copy backend and frontend
COPY backend ./
COPY frontend /app/frontend

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
