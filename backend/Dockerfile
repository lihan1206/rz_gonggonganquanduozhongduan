FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY start.sh .

RUN chmod +x /app/start.sh && mkdir -p /app/uploads

EXPOSE 8000

CMD ["/app/start.sh"]
