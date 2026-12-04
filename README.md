# StockNest

Full-stack starter structure for the Warehouse StockNest.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Authentication foundation: Express sessions + SQLite session store + bcrypt

## Folder layout
- `client/` React frontend
- `server/` Express API and SQLite database

## Setup

Open this root folder in VS Code.

### 1. Backend
```powershell
cd server
npm install
Copy-Item .env.example .env
npm run dev
```

Backend: https://stocknest-a8s5.onrender.com  
Health check: https://stocknest-a8s5.onrender.com/api/health

### 2. Frontend
Open a second terminal:
```powershell
cd client
npm install
npm run dev
```

Frontend: http://localhost:5173

### Optional: run both from the root
```powershell
npm install
npm run install:all
npm run dev
```

## Important
This package provides the complete frontend/backend project structure and a runnable starter. The database schema, API health route, session foundation, auth/role middleware helpers, and initial UI shell are included. Feature workflows such as first-admin setup, full login/logout, warehouse CRUD, box CRUD, typo-tolerant search, rack-map interactions, and historical floor snapshots still need to be implemented and tested. Do not treat placeholder screens as completed features.
