FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 payment
COPY . .
USER payment
EXPOSE 8000
CMD ["sh", "docker-entrypoint.sh"]
