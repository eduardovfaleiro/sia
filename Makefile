.PHONY: dev

dev:
	cd backend && npm run db:up
	(cd backend && npm run dev) & (cd backend && npm run schedule) & (cd frontend && npm run dev) & wait
