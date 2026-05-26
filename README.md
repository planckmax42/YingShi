# Helmet AI Monitor

This repository is split into two independent projects:

- `frontend/`: React + Vite monitoring UI.
- `backend/`: Spring Boot API, frame queue pipeline, RabbitMQ, and object storage integration.

## Frontend

```bash
cd frontend
pnpm install
pnpm dev --host 127.0.0.1
```

The frontend calls `/api` by default. In local development, Vite proxies `/api`
to `http://127.0.0.1:8088`. In production, configure your web server to proxy
`/api` to the Spring Boot backend, or build with `VITE_API_BASE_URL` set to the
public backend origin.

## Backend

```bash
cd backend
export YS7_ACCESS_TOKEN="your_access_token"
export ALIYUN_OSS_ENDPOINT="https://oss-cn-hangzhou.aliyuncs.com"
export ALIYUN_OSS_ACCESS_KEY_ID="your_access_key_id"
export ALIYUN_OSS_ACCESS_KEY_SECRET="your_access_key_secret"
export ALIYUN_OSS_BUCKET="your_bucket"
mvn spring-boot:run
```

If the frontend and backend use different origins in production, also allow the
frontend origin:

```bash
export APP_CORS_ALLOWED_ORIGIN_PATTERNS="https://your-frontend-domain.com"
```

The backend connects to local RabbitMQ at `127.0.0.1:5672` by default.
RabbitMQ management UI is usually `http://127.0.0.1:15672`.
Submitted frames are uploaded to the configured object storage first. The queue
task then carries the frame `objectKey`/`objectUri` instead of the image bytes.

## IntelliJ IDEA

Open the repository root, then import `backend/pom.xml` as a Maven module.
For the Spring Boot run configuration:

- Main class: `com.example.helmetai.HelmetAiApplication`
- Use classpath of module: `backend`
- Working directory: `<repo>/backend`
