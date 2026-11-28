# ---------------------------------------------------------------------------
# LeoControlWeb — üretim imajı
#
# Çok aşamalı build GEREKMİYOR: frontend/dist zaten depoda hazır.
# Böylece hedef bilgisayarda Node.js gerekmez.
# ---------------------------------------------------------------------------
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TZ=Europe/Istanbul

WORKDIR /app

# Healthcheck ve migration için gerekli araçlar
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Bağımlılıklar önce kopyalanır → katman önbelleği korunur
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Uygulama kodu
COPY backend/ /app/backend/
COPY frontend/dist/ /app/frontend/dist/

# Log ve yedek klasörleri
RUN mkdir -p /app/logs /app/backups

WORKDIR /app/backend

EXPOSE 8000

# Migration + sunucu. Migration idempotent olduğu için her açılışta güvenle çalışır.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers"]
