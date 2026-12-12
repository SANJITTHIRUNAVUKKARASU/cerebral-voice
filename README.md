# Cerebral-Voice

**Content-Invariant Voice Affect Sensing with a Fail-Closed Borrower-Protection Kernel**

Cerebral-Voice analyzes uploaded WAV recordings and live 16 kHz microphone streams to detect vocal stress and distress, enforce fail-closed protective actions (`NORMAL` $\rightarrow$ `VULNERABLE` $\rightarrow$ `HUMAN_REVIEW`), and provide an auditable supervisor console.

---

## 1. Architecture & Stack

| Layer | Technology | Port | Responsibility |
| --- | --- | --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Vitest | `5173` | Operations Console, Live Waveform Studio, Forensics, Alerts, Governance, System Status, Docs & Debug Playbook |
| **Backend** | Laravel 12, PHP 8.3, Sanctum, Reverb, Redis Queue | `8000` / `8080` | Auth & RBAC (`admin`, `supervisor`, `analyst`, `operator`), PostgreSQL persistence, Transactional Safety Kernel, Audit Logs |
| **AI Service** | Python 3.12, FastAPI, NumPy, SciPy, PyTorch (CPU), ONNX Runtime, openSMILE | `8001` | Audio validation, `8 kHz -> 16 kHz` resampling, `1000 ms / 500 ms` windowing, Affect Scoring, WebSocket streaming, Fail-Closed evaluator |
| **Data & Broker** | PostgreSQL 17, Redis 7 | Internal (`5432` / `6379`) | Persistent relational schema (11 migrations) + job/cache broker |

### Communication & Security Model
1. React authenticates with Laravel (`POST /api/v1/auth/login`) via Sanctum Bearer tokens.
2. For live microphone streaming, React requests a short-lived, session-scoped **HS256 JWT** (`POST /api/v1/sessions/{id}/stream-token`) and connects to Python (`ws://localhost:8001/ws/v1/sessions/{id}?token=...`).
3. For uploaded WAVs, Laravel stores the file in `storage/app/private/audio/`, returns `202 Accepted`, and runs `ProcessAudioJob::dispatchAfterResponse(...)` against Python (`POST http://ai-service:8001/api/v1/audio/analyze`).
4. Python submits live predictions and fail-closed events to Laravel's **HMAC-SHA256** authenticated internal endpoint (`POST /api/internal/v1/sessions/{id}/events`).
5. Laravel's `SafetyKernelService` enforces row-locked transactions (`lockForUpdate()`), append-only `safety_events`, and monotonic safety transitions. Neither React nor Python can clear an active distress latch—only an authorized `admin` or `supervisor` can release it via `POST /api/v1/sessions/{id}/release`.

---

## 2. Fresh Machine Setup (From `git clone`)

### Prerequisites
- **Required**: **Git** and **Docker Desktop** (with WSL 2 enabled on Windows). *PostgreSQL 17, Redis 7, PHP 8.3, and Python AI run inside Docker containers—no separate database or Redis installation is needed.*
- **Optional (for local tests / scripts outside Docker)**: **Node.js 22+** and **Python 3.12+**.
- **Windows One-Click Installer**: Run `.\install-prerequisites.bat` or follow [docs/prerequisites.md](docs/prerequisites.md).

### Step 1: Clone & Configure
```powershell
git clone https://github.com/Sujeesh335/cerebral-voice.git C:\cerebralvoice
cd C:\cerebralvoice
copy .env.example .env
```

### Step 2: One-Time Online Build, Bootstrap & Database Seed
```powershell
docker compose build --progress=plain
docker compose up -d
docker compose logs -f backend   # Wait for "Server running on [http://0.0.0.0:8000]", then press Ctrl+C
docker compose exec backend php artisan migrate:fresh --seed --force
```

### Step 3: Daily Start / Stop (100% Offline)
```powershell
# Start offline & print URLs
cd C:\cerebralvoice
.\start.ps1

# Stop all containers (preserves Postgres & Redis volumes)
docker compose down
```

---

## 3. Service URLs & Seeded Role Accounts

| Service | URL |
| --- | --- |
| React Operations Console | `http://localhost:5173` |
| Laravel Public API | `http://localhost:8000/api/v1` |
| Python FastAPI Swagger Docs | `http://localhost:8001/docs` |
| Python AI Health Check | `http://localhost:8001/health` |
| Laravel Reverb WebSocket | `ws://localhost:8080` |

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| `admin` | `admin@cerebralvoice.local` | `password` | Full governance + authorized latch release |
| `supervisor` | `supervisor@cerebralvoice.local` | `password` | Handoff review + authorized latch release |
| `analyst` | `analyst@cerebralvoice.local` | `password` | Session forensics + model governance |
| `operator` | `operator@cerebralvoice.local` | `password` | Audio ingestion + action acknowledgement |

---

## 4. Step-by-Step Demo Walkthrough

1. **Sign In**: Open `http://localhost:5173` (unauthenticated users are automatically redirected to `/login`). Select **Supervisor** (`supervisor@cerebralvoice.local` / `password`) and click **Sign In to Console**.
2. **Normal Session (`CALM` $\rightarrow$ `NORMAL`)**:
   - In **Batch Recording Upload**, keep `16 kHz`, select `storage/samples/demo_calm_normal.wav`, and click **Upload & Analyze**.
   - Refresh telemetry (`1–2 s`): the session shows `[completed]` and `NORMAL` (`CONTINUE` permitted).
3. **Vocal Stress / Anger (`ANGRY` $\rightarrow$ `VULNERABLE`)**:
   - Upload `storage/samples/demo_angry_vulnerable.wav` (`16 kHz`).
   - Safety state transitions monotonically to `VULNERABLE` (`CONTINUE` restricted; will not downgrade back to `NORMAL` on quiet trailing pauses).
4. **Fail-Closed Distress Latch & Telephony (`DISTRESSED` $\rightarrow$ `HUMAN_REVIEW`)**:
   - Upload `storage/samples/demo_distressed_panic_latch.wav` (`16 kHz`) or switch the dropdown to `8 kHz` and upload `storage/samples/demo_telephony_8k_distressed.wav`.
   - Safety state latches into `HUMAN_REVIEW` (`CONTINUE` strictly blocked).
5. **Session Forensics (`/sessions/:id`)**:
   - Click **Inspect ->** on any session to view the 6 KPI factor widgets (each with an `(i)` calculation modal), **Arousal & Valence Timeline**, **Emotion Breakdown** bar chart, **Call Risk Strip**, **Append-Only Safety Events** (with timestamps), and full-height **Recommended Actions** (with `Acknowledge` / `Complete` buttons and live elapsed/resolution durations).
6. **Human Handoff & Authorized Release**:
   - Click **Request Handoff** or **Release Latch** to open the custom audit confirmation modal, enter a reason, and confirm. View flagged queues in **Safety Alerts & Handoff** (`/alerts`).
7. **Live Microphone Stream**:
   - Click **Start Live Stream**, allow microphone access, and speak to see the mirrored 24-bar oscilloscope waveform, VU meter, live `Affect`/`Safety`/`Arousal`/`Valence` pills, and 4-class probability bars update every 500 ms.
8. **Governance, Health, Docs & Debug**:
   - **Model Governance** (`/evaluation`): Live PostgreSQL inference telemetry + offline ground-truth benchmarks.
   - **System Status** (`/status`): Live health checks for all 6 backend/infrastructure services + manual queue flush button.
   - **Documentation & FAQ** (`/docs`): Acoustic formulas, safety decision matrix, RBAC, and setup guide.
   - **Debug & Commands** (`/debug`): Searchable troubleshooting runbook with 1-click copyable commands.

---

## 5. Audio Scoring & Dataset Transparency

### What Runs During Live & Upload Inference (`cva-mvp-0.1-baseline`)
Currently, [predictor.py](file:///C:/cerebralvoice/ai-service/app/inference/predictor.py) scores each `1000 ms` (`500 ms` hop) mono `16 kHz` window using deterministic acoustic signal properties:
- **RMS Energy**: $\text{rms} = \sqrt{\text{mean}(x^2)}$
- **Zero-Crossing Rate (ZCR)**: rate of sign flips across consecutive samples
- **Arousal (`0.05–0.98`)**: $\text{clip}(2.8 \cdot \text{rms} + 0.45 \cdot \text{zcr},\ 0.05,\ 0.98)$
- **Valence (`-0.95–0.85`)**: $\text{clip}(0.30 - 0.90 \cdot \text{arousal},\ -0.95,\ 0.85)$
- **Class Thresholds**: `< 0.42` `calm` | `0.42–0.65` `stressed` | `0.65–0.78` `angry` | `>= 0.78` `distressed`

### What Datasets & Trained Artifacts Power Model Governance
Offline training and evaluation ([train_and_eval_datasets.py](file:///C:/cerebralvoice/ai-service/training/train_and_eval_datasets.py)) use **CREMA-D** (`7,442` WAVs), **RAVDESS** (`1,440` WAVs), and synthetic **`roleplay_en_in`** (`240` WAVs across 20 speakers and 10 matched-text scripts with `8 kHz` telephony augmentation), producing `storage/models/cva-cremad-ravdess-0.2.npz` and `storage/models/evaluation_report.json`.

---

## 6. Reproduction of Every Reported Number

### 1. Generate the 5 Synthetic Category Demo WAVs (`storage/samples/`)
```powershell
cd C:\cerebralvoice\ai-service
.\.venv\Scripts\python.exe scripts\generate_sample_wav.py
```
Outputs: `demo_calm_normal.wav` (`16 kHz`), `demo_stressed_vulnerable.wav` (`16 kHz`), `demo_angry_vulnerable.wav` (`16 kHz`), `demo_distressed_panic_latch.wav` (`16 kHz`), `demo_telephony_8k_distressed.wav` (`8 kHz`).

### 2. Build Manifest (`6,004` Utterances) & Reproduce Evaluation Benchmarks
With **CREMA-D** (`7,442` WAVs in `ai-service/datasets/cremad/`) and **RAVDESS** (`1,440` WAVs in `ai-service/datasets/ravdess/`):
```powershell
cd C:\cerebralvoice\ai-service
.\.venv\Scripts\python.exe -m scripts.generate_roleplay_dataset
.\.venv\Scripts\python.exe -m training.build_manifest
.\.venv\Scripts\python.exe -m training.train_and_eval_datasets
```
Speaker-disjoint split (`75% train / 10% val / 15% test` by MD5 hash of `speaker_id`) produces `ai-service/datasets/manifest.csv` (**6,004** 4-class mapped utterances: `3,887` train, `1,104` val, `1,013` unseen test) and writes `storage/models/evaluation_report.json`:

| Metric | Reproduced Value |
| --- | --- |
| `train_utterances` / `test_utterances` | `3,887` / `1,013` |
| `macro_f1` | `0.4444` |
| `arousal_mae` / `arousal_ccc` | `0.164` / `0.3762` |
| `valence_mae` / `valence_ccc` | `0.2798` / `0.3198` |
| `matched_text_delta` | `0.2805` |
| `p95_latency_ms` | `0.0572 ms` |

### 3. Automated Test Suites
```powershell
# Python AI & Fail-Closed Safety Kernel (10/10 tests pass)
cd C:\cerebralvoice\ai-service; .\.venv\Scripts\pytest.exe -v

# React Frontend (2/2 Vitest tests pass + TypeScript production build)
cd C:\cerebralvoice\frontend; npm test -- --run; npm run build
```

---

## 7. Standardized Database & API Contracts

- **Database**: 11 ordered Laravel PostgreSQL migrations (`users`, `model_versions`, `sessions`, `audio_assets`, `affect_predictions` with unique `(session_id, model_version_id, window_start_ms)`, `safety_states`, `safety_events`, `recommended_actions`, `handoff_events`, `audit_logs`, `personal_access_tokens`).
- **Session statuses**: `created | queued | processing | completed | failed`
- **Safety states**: `NORMAL | VULNERABLE | HUMAN_REVIEW`
- **Contracts**: See [shared/contracts/openapi/api-contracts.yaml](shared/contracts/openapi/api-contracts.yaml) and [shared/contracts/schemas/prediction-response.schema.json](shared/contracts/schemas/prediction-response.schema.json).
