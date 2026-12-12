if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d

Write-Host ""
Write-Host "Cerebral-Voice AI is running!" -ForegroundColor Green
Write-Host "  React Dashboard : http://localhost:5173"
Write-Host "  Laravel API     : http://localhost:8000/api/v1"
Write-Host "  AI Swagger Docs : http://localhost:8001/docs"
Write-Host "  AI Health       : http://localhost:8001/health"
Write-Host "  Reverb WS       : ws://localhost:8080"
Write-Host ""
Write-Host "Default Login : supervisor@cerebralvoice.local / password" -ForegroundColor Cyan
Write-Host "Sample WAVs   : storage\samples\sample_16k_calm.wav, storage\samples\sample_8k_telephony.wav"
