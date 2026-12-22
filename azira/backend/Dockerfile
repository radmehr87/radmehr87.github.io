# Build from the azira/ folder:  docker build -f backend/Dockerfile -t azira .
FROM python:3.11-slim
WORKDIR /srv
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY index.html track.html admin.html site/
COPY assets site/assets
COPY atr site/atr
COPY shop site/shop
COPY backend/app app
ENV AZIRA_SITE_DIR=/srv/site AZIRA_DB=/data/azira.db PYTHONUNBUFFERED=1
RUN useradd -m azira && mkdir /data && chown azira /data
USER azira
VOLUME /data
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
