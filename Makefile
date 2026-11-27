.PHONY: help install dev test test-coverage build clean docker-up docker-down

help:
	@echo "Available commands:"
	@echo "  make install       - Install backend dependencies"
	@echo "  make dev           - Start backend development server"
	@echo "  make test          - Run backend test suite"
	@echo "  make test-coverage - Run test suite with coverage report"
	@echo "  make build         - Compile backend TypeScript"
	@echo "  make docker-up     - Start local MongoDB container"
	@echo "  make docker-down   - Stop local MongoDB container"
	@echo "  make clean         - Remove build artifacts and node_modules"

install:
	cd backend && npm install

dev:
	cd backend && npm run dev

test:
	cd backend && npm test

test-coverage:
	cd backend && npm run test:coverage

build:
	cd backend && npm run build

docker-up:
	docker compose up -d mongodb

docker-down:
	docker compose down

clean:
	rm -rf backend/dist backend/coverage

