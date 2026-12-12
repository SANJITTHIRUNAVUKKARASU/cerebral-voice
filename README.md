# Cerebral-Voice AI

**Content-Invariant Voice Affect Sensing with a Fail-Closed Borrower-Protection Kernel**

## Architecture

- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Recharts (port `5173`)
- **Backend (`backend/`)**: Laravel 12 + PHP 8.3+ + PostgreSQL 17 + Redis 7 + Laravel Reverb (ports `8000`, `8080`)
- **AI Service (`ai-service/`)**: Python 3.12 + FastAPI + PyTorch (CPU) / WavLM-Base+ / openSMILE eGeMAPS / ONNX Runtime (port `8001`)

## Quick Start

### First-Time Online Build
```powershell
cd C:\cerebralvoice
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose build --progress=plain
docker compose up -d
docker compose logs -f backend   # Wait until "Server running on [http://0.0.0.0:8000]"
```

### Offline Daily Start / Stop
```powershell
# Start (offline)
.\start.ps1
# or: docker compose up -d

# Stop
docker compose down
```

## Service URLs & Default Login

| Service | URL |
| --- | --- |
| React Web Dashboard | `http://localhost:5173` |
| Laravel Public API | `http://localhost:8000/api/v1` |
| Python AI Swagger Docs | `http://localhost:8001/docs` |
| Python AI Health Check | `http://localhost:8001/health` |
| Laravel Reverb WebSocket | `ws://localhost:8080` |

- **Default Login**: `supervisor@cerebralvoice.local` / `password`
- **Sample WAVs**: `storage/samples/sample_16k_calm.wav` and `storage/samples/sample_8k_telephony.wav`

## Standardized Contracts

- **Session statuses**: `created | queued | processing | completed | failed`
- **Safety states**: `NORMAL | VULNERABLE | HUMAN_REVIEW`
- **Streaming auth**: Stateless HS256 JWT (`stream-token`) issued by Laravel, verified by Python
- **Internal callback**: `POST /api/internal/v1/sessions/{id}/events` signed with `X-Internal-Signature` (HMAC-SHA256)
