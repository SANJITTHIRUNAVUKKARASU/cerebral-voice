# Prerequisites Guide (New Machine Setup)

## What You Need to Install vs. What Docker Provides

| Software | Need to Install? | Why |
| --- | --- | --- |
| **Git** | **Yes** | Clone the repository and pull updates |
| **Docker Desktop** (with WSL 2) | **Yes** | Runs all 7 project services cleanly |
| **PostgreSQL 17** | **No** (Auto in Docker) | Runs inside `cerebralvoice-postgres-1` container |
| **Redis 7** | **No** (Auto in Docker) | Runs inside `cerebralvoice-redis-1` container |
| **PHP 8.3 / Composer / Laravel 12** | **No** (Auto in Docker) | Runs inside `backend`, `queue`, and `reverb` containers |
| **Node.js 22+ & npm** | Optional (Recommended) | Only needed if running `npm test` / `npm run build` outside Docker |
| **Python 3.12+** | Optional (Recommended) | Only needed if running `pytest` or `generate_sample_wav.py` outside Docker |

---

## Option A: One-Click Windows Installer

Double-click **[install-prerequisites.bat](../install-prerequisites.bat)** (or run it from PowerShell):

```powershell
cd C:\cerebralvoice
.\install-prerequisites.bat
```

It checks and installs **Git**, **Docker Desktop**, **Node.js LTS**, **Python 3.12**, and enables **WSL 2** via `winget`.

---

## Option B: Step-by-Step Manual Installation (Windows)

1. **Git**: Download from [git-scm.com/download/win](https://git-scm.com/download/win) and install with defaults.
2. **WSL 2**: Open Administrator PowerShell and run:
   ```powershell
   wsl --install --no-distribution
   ```
   *(Restart Windows if prompted.)*
3. **Docker Desktop**: Download from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/), install, launch it, and wait until the bottom-left status says **Engine running**.
4. **Optional — Node.js 22 LTS**: Download from [nodejs.org](https://nodejs.org/).
5. **Optional — Python 3.12**: Download from [python.org/downloads](https://www.python.org/downloads/) (check **"Add python.exe to PATH"**).

---

## Next Step After Installing Prerequisites

```powershell
cd C:\cerebralvoice
copy .env.example .env
docker compose build --progress=plain
docker compose up -d
docker compose exec backend php artisan migrate:fresh --seed --force
```
