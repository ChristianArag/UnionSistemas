FROM python:3.11-slim

WORKDIR /app

RUN mkdir -p /database /app/seed && chmod 0777 /database

COPY schema_unificado.sql init_and_serve.py ./
COPY seed/ ./seed/

ENV DB_FILE=/database/union_sistemas.db \
    PORT=8080 \
    SEED_DEMO=true \
    PYTHONUNBUFFERED=1

VOLUME ["/database"]
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=5 \
  CMD python -c "import urllib.request,sys; r=urllib.request.urlopen('http://127.0.0.1:8080/health',timeout=3); sys.exit(0 if r.status==200 else 1)"

CMD ["python", "/app/init_and_serve.py"]
