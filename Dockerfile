FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY apps/web apps/web
COPY packages packages
COPY content content
COPY tsconfig.json .
RUN npm run build
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY packages packages
COPY content content
COPY apps/api apps/api
COPY evals evals
COPY --from=web /app/apps/web/dist apps/web/dist
RUN python -m unittest discover -s evals
USER 10001
CMD ["sh","-c","exec uvicorn apps.api.main:app --host 0.0.0.0 --port ${PORT:-8000} --ws-max-size 16384"]
