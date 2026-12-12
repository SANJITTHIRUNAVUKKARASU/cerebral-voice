# Local Development Setup

## Prerequisites

- **Git**
- **Node.js 22+** and **npm**
- **Python 3.12+** (currently verified on Python 3.13 locally; Docker uses Python 3.12)
- **Docker Desktop** (for running PostgreSQL 17, Redis 7, Laravel 12 + PHP 8.3, Reverb, and Queue Worker)

## Local Verification (Without Docker)

### 1. Python AI Service (`ai-service/`)
```powershell
cd ai-service
.\.venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```
Run tests:
```powershell
.\.venv\Scripts\pytest.exe -v
```

### 2. React Frontend (`frontend/`)
```powershell
cd frontend
npm run dev
```
Run tests & build:
```powershell
npm test -- --run
npm run build
```

### 3. Full Stack via Docker Compose
```powershell
cp .env.example .env
docker compose up --build -d
docker compose exec backend php artisan migrate --force
```
