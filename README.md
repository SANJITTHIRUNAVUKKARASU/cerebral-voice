# Cerebral-Voice AI

**Content-Invariant Voice Affect Sensing with a Fail-Closed Borrower-Protection Kernel**

## Architecture

- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Recharts (port `5173`)
- **Backend (`backend/`)**: Laravel 12 + PHP 8.3+ + PostgreSQL 17 + Redis 7 + Laravel Reverb (ports `8000`, `8080`)
- **AI Service (`ai-service/`)**: Python 3.12 + FastAPI + PyTorch (CPU) / WavLM-Base+ / openSMILE eGeMAPS / ONNX Runtime (port `8001`)

---

## Fresh Machine Setup (From `git clone`)

### Prerequisites
- **Git** & **Docker Desktop** (WSL 2 enabled on Windows). *PostgreSQL 17, Redis 7, PHP 8.3, and Python AI run automatically inside Docker — no separate database or Redis install needed.*
- **Node.js 22+** & **Python 3.12+** *(optional, for local Vitest/Pytest or generating sample WAVs outside Docker)*.
- **Windows One-Click Installer**: Run `.\install-prerequisites.bat` or see [docs/prerequisites.md](docs/prerequisites.md) for step-by-step instructions.

### 1. Clone & Configure
```powershell
git clone https://github.com/Sujeesh335/cerebral-voice.git C:\cerebralvoice
cd C:\cerebralvoice
copy .env.example .env
```

### 2. One-Time Online Build, Bootstrap & Database Seed
```powershell
docker compose build --progress=plain
docker compose up -d
docker compose logs -f backend   # Wait for "Server running on [http://0.0.0.0:8000]", then press Ctrl+C
docker compose exec backend php artisan migrate:fresh --seed --force
```

### 3. Generate Synthetic Category Demo WAVs *(Optional)*
```powershell
cd C:\cerebralvoice\ai-service
python -m venv .venv
.\.venv\Scripts\pip.exe install fastapi "uvicorn[standard]" pydantic pydantic-settings PyJWT httpx python-multipart numpy scipy soundfile pytest hypothesis
.\.venv\Scripts\python.exe scripts\generate_sample_wav.py
```

### 4. Daily Start / Stop (100% Offline)
```powershell
# Start offline & print URLs
cd C:\cerebralvoice
.\start.ps1

# Stop
docker compose down
```

---

## Service URLs & Seeded Accounts

| Service | URL |
| --- | --- |
| React Web Dashboard | `http://localhost:5173` |
| Laravel Public API | `http://localhost:8000/api/v1` |
| Python AI Swagger Docs | `http://localhost:8001/docs` |
| Python AI Health Check | `http://localhost:8001/health` |
| Laravel Reverb WebSocket | `ws://localhost:8080` |

- **Seeded Accounts** (password: `password`):
  - `admin@cerebralvoice.local` (`admin`)
  - `supervisor@cerebralvoice.local` (`supervisor`)
  - `analyst@cerebralvoice.local` (`analyst`)
  - `operator@cerebralvoice.local` (`operator`)
- **Sample WAVs**: `storage/samples/demo_calm_normal.wav`, `demo_stressed_vulnerable.wav`, `demo_angry_vulnerable.wav`, `demo_distressed_panic_latch.wav`, `demo_telephony_8k_distressed.wav`

## Standardized Contracts

- **Session statuses**: `created | queued | processing | completed | failed`
- **Safety states**: `NORMAL | VULNERABLE | HUMAN_REVIEW`
- **Streaming auth**: Stateless HS256 JWT (`stream-token`) issued by Laravel, verified by Python
- **Internal callback**: `POST /api/internal/v1/sessions/{id}/events` signed with `X-Internal-Signature` (HMAC-SHA256)
