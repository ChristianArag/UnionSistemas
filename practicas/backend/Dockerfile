# ─────────────────────────────────────────────────────────────
#  Backend Dockerfile — FastAPI (Python 3.11-slim)
#  PDF: LibreOffice headless convierte el .xlsx oficial a PDF.
# ─────────────────────────────────────────────────────────────

FROM python:3.11-slim

# Dependencias de sistema: pymssql/FreeTDS + LibreOffice (xlsx → pdf)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    libssl-dev \
    libffi-dev \
    unixodbc-dev \
    freetds-dev \
    freetds-bin \
    libreoffice-calc-nogui \
    fonts-dejavu-core \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copiar requirements primero (mejor cache de capas)
COPY requirements.txt .

# Instalar dependencias Python (excluir pywin32 que es solo Windows)
RUN pip install --no-cache-dir --upgrade pip \
    && grep -v "pywin32" requirements.txt > requirements_linux.txt \
    && pip install --no-cache-dir -r requirements_linux.txt \
    && rm requirements_linux.txt

# Copiar código de la aplicación y scripts de inicialización
COPY app/ ./app/
COPY scripts/ ./scripts/

# Directorios de storage y BD compartida (/database)
RUN mkdir -p /database /app/storage/database /app/storage/templates \
    /app/storage/generated /app/storage/datafile /tmp/lo_profiles \
    && chmod 0777 /database

EXPOSE 8000

CMD ["python", "-c", "import os, uvicorn; os.umask(0); uvicorn.run('app.main:app', host='0.0.0.0', port=8000, workers=1)"]
