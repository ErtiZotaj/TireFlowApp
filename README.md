# TireFlow (clean structure)

This project is split cleanly into **frontend** and **backend**.

- `frontend/` → static UI (HTML/CSS/JS)
- `backend/` → Node.js (Express) API + authentication + MySQL + Excel export

The backend also serves the frontend so the app runs from **one URL**.

## Run locally (recommended)

### Option A: Docker (easiest)

1) Install Docker Desktop
2) From the project root:

```bash
docker compose up --build
```

3) Open:

- http://localhost:3000

### Option B: Run MySQL + Node manually

1) Start MySQL and create a database named `tireflow`
2) Configure env:

```bash
cp backend/.env.example backend/.env
```

3) Install and run backend:

```bash
cd backend
npm install
npm run dev
```

4) Open:

- http://localhost:3000

## Important

Do **not** open `frontend/index.html` directly (file://). This app requires the backend API, so it must be opened from a **server URL** (http/https).

## Deployment

Deploy the **backend** as a single web service and point it to a hosted MySQL database.

If you want, tell me your platform (Render/Railway/Fly.io/VPS) and I’ll give you the exact deploy steps.
