# Cerebral-Voice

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

### 3. Daily Start / Stop (100% Offline)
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

---

## Step-by-Step Demo Walkthrough

1. **Sign In**: Open `http://localhost:5173/login`, select **Supervisor** (`supervisor@cerebralvoice.local` / `password`), and click **Sign In to Console**.
2. **Demonstrate Normal Flow**: In **Batch Recording Upload** (`16 kHz`), upload `storage/samples/demo_calm_normal.wav`. It processes automatically to `completed` with safety state `NORMAL` (`CONTINUE` allowed).
3. **Demonstrate Vocal Stress / Anger**: Upload `storage/samples/demo_angry_vulnerable.wav` (`16 kHz`). Safety state transitions monotonically to `VULNERABLE` (`CONTINUE` restricted).
4. **Demonstrate Fail-Closed Distress Latch & Telephony**:
   - Upload `storage/samples/demo_distressed_panic_latch.wav` (`16 kHz`) or `storage/samples/demo_telephony_8k_distressed.wav` (`8 kHz`).
   - Safety state latches into `HUMAN_REVIEW` (`CONTINUE` strictly blocked).
5. **Inspect Session Forensics**: Click **Inspect ->** on any session to view the 6 factor KPI widgets (with `(i)` calculation modals), **Arousal & Valence Timeline**, **Emotion Breakdown**, **Call Risk Strip**, **Append-Only Safety Events**, and interactive **Recommended Actions** (`Acknowledge` / `Complete`).
6. **Human Handoff & Authorized Latch Release**: Click **Request Handoff** or **Release Latch** to open the custom audit confirmation modal, then check **Safety Alerts & Handoff** (`/alerts`).
7. **Live Microphone Stream**: Click **Start Live Stream** to view the mirrored 24-bar voice waveform, VU meter, live `arousal`/`valence`/`safety` pills, and 4-class probability bars.
8. **Governance, Health & Troubleshooting**: Show **Model Governance** (`/evaluation`), **System Status** (`/status`), **Documentation & FAQ** (`/docs`), and **Debug & Commands** (`/debug`).

---

## Reproduction of Every Reported Number

### 1. Synthetic Category Demo WAVs (`storage/samples/`)
```powershell
cd C:\cerebralvoice\ai-service
.\.venv\Scripts\python.exe scripts\generate_sample_wav.py
```
Produces 5 deterministic WAVs (`demo_calm_normal.wav`, `demo_stressed_vulnerable.wav`, `demo_angry_vulnerable.wav`, `demo_distressed_panic_latch.wav`, `demo_telephony_8k_distressed.wav`).

### 2. Datasets, Manifest (`6,004` Utterances) & Evaluation Benchmarks
Place **CREMA-D** (`7,442` WAVs in `ai-service/datasets/cremad/`) and **RAVDESS** (`1,440` WAVs in `ai-service/datasets/ravdess/`), then run:
```powershell
cd C:\cerebralvoice\ai-service
.\.venv\Scripts\python.exe -m scripts.generate_roleplay_dataset
.\.venv\Scripts\python.exe -m training.build_manifest
.\.venv\Scripts\python.exe -m training.train_and_eval_datasets
```
Reproduces `ai-service/datasets/manifest.csv` (**6,004** speaker-disjoint utterances: `3,887` train / `1,013` test) and writes `storage/models/evaluation_report.json`:
- **Macro-F1**: `0.4444`
- **Arousal MAE / CCC**: `0.164` / `0.3762`
- **Valence MAE / CCC**: `0.2798` / `0.3198`
- **Matched-Text Delta**: `0.2805`
- **p95 Latency**: `0.0572 ms`

### 3. Automated Test Suites
```powershell
# Python AI & Fail-Closed Safety Kernel (10/10 tests)
cd C:\cerebralvoice\ai-service; .\.venv\Scripts\pytest.exe -v

# React Frontend (2/2 tests + TypeScript production build)
cd C:\cerebralvoice\frontend; npm test -- --run; npm run build
```

---

## Standardized Contracts

- **Session statuses**: `created | queued | processing | completed | failed`
- **Safety states**: `NORMAL | VULNERABLE | HUMAN_REVIEW`
- **Streaming auth**: Stateless HS256 JWT (`stream-token`) issued by Laravel, verified by Python
- **Internal callback**: `POST /api/internal/v1/sessions/{id}/events` signed with `X-Internal-Signature` (HMAC-SHA256)
