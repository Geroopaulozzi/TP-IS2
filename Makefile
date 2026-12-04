# Atajos para levantar y testear el proyecto. Uso: `make` (lista los comandos) o `make <comando>`.
# Corre desde la raíz del repo. No hace falta activar el venv: usa sus programas directamente.

BACKEND  := backend
FRONTEND := frontend
VENV     := $(BACKEND)/venv/bin

.PHONY: help instalar seed backend frontend levantar demo test test-backend test-frontend

help: ## Lista los comandos
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  make %-14s %s\n", $$1, $$2}'

instalar: ## La primera vez: crea el venv, instala dependencias y carga la base
	cd $(BACKEND) && python3 -m venv venv
	$(VENV)/pip install -r $(BACKEND)/requirements.txt
	cd $(FRONTEND) && npm install
	$(MAKE) seed

seed: ## Recarga la base con los datos de prueba (borra todo lo que haya)
	cd $(BACKEND) && venv/bin/python -m app.db.seed

backend: ## Levanta solo el backend (http://localhost:8010)
	cd $(BACKEND) && venv/bin/uvicorn app.main:app --reload --port 8010

frontend: ## Levanta solo el frontend (http://localhost:5173)
	cd $(FRONTEND) && npm run dev

levantar: ## Levanta backend y frontend juntos. Ctrl+C corta los dos
	$(MAKE) -j2 backend frontend

demo: seed levantar ## Recarga la base y levanta todo: lo de cada día y antes de presentar

test: test-backend test-frontend ## Corre los tests de los dos, con cobertura

test-backend: ## Tests del backend
	cd $(BACKEND) && venv/bin/pytest

test-frontend: ## Tests del frontend
	cd $(FRONTEND) && npm test
