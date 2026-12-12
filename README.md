# Cerebral-Voice AI

**Content-Invariant Voice Affect Sensing with a Fail-Closed Borrower-Protection Kernel**

## Architecture

- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Recharts (port `5173`)
- **Backend (`backend/`)**: Laravel 12 + PHP 8.3+ + PostgreSQL 17 + Redis 7 + Laravel Reverb (ports `8000`, `8080`)
- **AI Service (`ai-service/`)**: Python 3.12 + FastAPI + PyTorch / WavLM-Base+ / openSMILE eGeMAPS / ONNX Runtime (port `8001`)

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec backend php artisan migrate --seed
```

## Standardized Contracts

- **Session statuses**: `created | queued | processing | completed | failed`
- **Safety states**: `NORMAL | VULNERABLE | HUMAN_REVIEW`
- **Streaming auth**: Stateless HS256 JWT (`stream-token`) issued by Laravel, verified by Python
- **Internal callback**: `POST /api/internal/v1/sessions/{id}/events` signed with `X-Internal-Signature` (HMAC-SHA256)
