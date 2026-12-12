.PHONY: up down logs migrate test-ai test-frontend test-backend

up:
	docker compose up -d
	@echo "React Dashboard : http://localhost:5173"
	@echo "Laravel API     : http://localhost:8000/api/v1"
	@echo "AI Swagger Docs : http://localhost:8001/docs"
	@echo "Default Login   : supervisor@cerebralvoice.local / password"

down:
	docker compose down

logs:
	docker compose logs -f

migrate:
	docker compose exec backend php artisan migrate --force

test-ai:
	cd ai-service && pytest -v

test-frontend:
	cd frontend && npm test -- --run

test-backend:
	docker compose exec backend php artisan test
