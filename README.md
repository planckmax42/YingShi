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

## Backend

```bash
cd backend
docker compose up -d
export YS7_ACCESS_TOKEN="your_access_token"
mvn spring-boot:run
```

RabbitMQ management UI: `http://127.0.0.1:15672`, default `guest/guest`.

## IntelliJ IDEA

Open the repository root, then import `backend/pom.xml` as a Maven module.
For the Spring Boot run configuration:

- Main class: `com.example.helmetai.HelmetAiApplication`
- Use classpath of module: `backend`
- Working directory: `<repo>/backend`

