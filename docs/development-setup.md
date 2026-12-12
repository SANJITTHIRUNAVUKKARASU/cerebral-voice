# Local Development Setup (Fresh Machine from Git)

## Prerequisites

- **Git**
- **Docker Desktop** (for PostgreSQL 17, Redis 7, Laravel 12 + PHP 8.3, Reverb, Queue, Python 3.12 AI Service, and React)
- **Node.js 22+** and **npm** (for local frontend tests/build)
- **Python 3.12+** (for local `pytest` and sample WAV generation)

---

## Step-by-Step Fresh Setup

### 1. Clone Repository
```powershell
git clone https://github.com/Sujeesh335/cerebral-voice.git C:\cerebralvoice
cd C:\cerebralvoice
copy .env.example .env
```

### 2. Build & Start All 7 Docker Containers (One-Time Online)
```powershell
docker compose build --progress=plain
docker compose up -d
docker compose logs -f backend
```
Wait until `backend` prints `Server running on [http://0.0.0.0:8000]`, press `Ctrl+C`, then run:
```powershell
docker compose exec backend php artisan migrate:fresh --seed --force
```

### 3. Local Test Environments (Optional)

#### Python AI Service (`ai-service/`)
```powershell
cd C:\cerebralvoice\ai-service
python -m venv .venv
.\.venv\Scripts\pip.exe install fastapi "uvicorn[standard]" pydantic pydantic-settings PyJWT httpx python-multipart numpy scipy soundfile pytest hypothesis
.\.venv\Scripts\python.exe scripts\generate_sample_wav.py
.\.venv\Scripts\pytest.exe -v
```

#### React Frontend (`frontend/`)
```powershell
cd C:\cerebralvoice\frontend
npm install
npm test -- --run
npm run build
```

### 4. Subsequent Offline Restarts
```powershell
cd C:\cerebralvoice
.\start.ps1
```
