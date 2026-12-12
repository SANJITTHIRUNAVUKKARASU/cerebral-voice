@echo off
title Cerebral-Voice AI - Windows Prerequisites Installer
echo ============================================================
echo   Cerebral-Voice AI - Prerequisites Installer (Windows)
echo ============================================================
echo.
echo NOTE: PostgreSQL 17, Redis 7, PHP 8.3, and Python AI run inside
echo Docker containers automatically - you do NOT need to install
echo PostgreSQL or Redis separately.
echo.

where winget >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] winget is not available. Please install App Installer from Microsoft Store
    echo or follow docs\prerequisites.md for manual download links.
    pause
    exit /b 1
)

echo [1/4] Checking Git...
where git >nul 2>&1 || winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements

echo [2/4] Checking Docker Desktop...
where docker >nul 2>&1 || winget install --id Docker.DockerDesktop -e --accept-source-agreements --accept-package-agreements

echo [3/4] Checking Node.js 22 LTS (for local frontend tests)...
where node >nul 2>&1 || winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements

echo [4/4] Checking Python 3.12 (for local AI tests and WAV generation)...
where python >nul 2>&1 || winget install --id Python.Python.3.12 -e --accept-source-agreements --accept-package-agreements

echo.
echo Enabling WSL 2 (required by Docker Desktop)...
wsl --install --no-distribution >nul 2>&1

echo.
echo ============================================================
echo   Done! If Docker Desktop was just installed:
echo   1. Restart Windows if prompted for WSL 2.
echo   2. Open Docker Desktop and wait for "Engine running".
echo   3. Run: docker compose build --progress=plain ^&^& docker compose up -d
echo ============================================================
pause
