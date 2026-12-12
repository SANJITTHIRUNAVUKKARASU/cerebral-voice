.PHONY: up down logs migrate test-ai test-frontend test-backend

up:
	docker compose up --build -d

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
