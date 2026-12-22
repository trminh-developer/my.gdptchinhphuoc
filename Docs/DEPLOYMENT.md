# Docker & Docker Swarm Deployment Guide

This project consists of three services:
- **frontend**: React + Vite SPA served by Nginx ([frontend/Dockerfile](../frontend/Dockerfile), [frontend/nginx.conf](../frontend/nginx.conf)) on port `80`, proxying `/api/*` to `backend:3001`.
- **backend**: Next.js 15 API server ([backend/Dockerfile](../backend/Dockerfile)) using standalone output on port `3001` with healthcheck at `/api/health`.
- **postgres**: PostgreSQL 16 (`postgres:16-alpine`) with persistent volume `gdpt_pgdata`.

---

## 1. Build Docker Images

From the repository root:

```bash
docker build -t gdpt-chinh-phuoc-backend:latest ./backend
docker build -t gdpt-chinh-phuoc-frontend:latest ./frontend
```

If deploying to a multi-node Swarm cluster, tag and push the images to your container registry (e.g., Docker Hub, GHCR):

```bash
docker tag gdpt-chinh-phuoc-backend:latest <registry>/gdpt-chinh-phuoc-backend:latest
docker tag gdpt-chinh-phuoc-frontend:latest <registry>/gdpt-chinh-phuoc-frontend:latest
docker push <registry>/gdpt-chinh-phuoc-backend:latest
docker push <registry>/gdpt-chinh-phuoc-frontend:latest
```

---

## 2. Single-Host Full Stack (Docker Compose)

For testing or single-server deployment using [docker-compose.prod.yml](../docker-compose.prod.yml):

```bash
cp .env.swarm.example .env.swarm
# Edit .env.swarm with a strong POSTGRES_PASSWORD and JWT_SECRET

docker compose --env-file .env.swarm -f docker-compose.prod.yml up --build -d
```

Push the Prisma schema and optionally seed the database:

```bash
docker compose -f docker-compose.prod.yml exec backend npx --yes prisma@6.5.0 db push --skip-generate
```

---

## 3. Multi-Node / Production (Docker Swarm)

### 3.1 Initialize Swarm (on manager node)

```bash
docker swarm init
```

### 3.2 Configure Environment

```bash
cp .env.swarm.example .env.swarm
# Edit .env.swarm: set POSTGRES_PASSWORD, DATABASE_URL, DIRECT_URL, JWT_SECRET, CORS_ORIGIN, and image names if using a registry
```

Load the environment variables into your shell before deploying (since `docker stack deploy` reads shell environment variables, not `.env` files automatically):

**Linux / macOS (bash/zsh):**
```bash
set -a
source .env.swarm
set +a
```

**Windows (PowerShell):**
```powershell
Get-Content .env.swarm | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
  }
}
```

### 3.3 Deploy the Stack

```bash
docker stack deploy -c docker-stack.yml --with-registry-auth gdpt
```

### 3.4 Initialize Database Schema

Run `prisma db push` once against the running `postgres` service (from a manager node or any node attached to `gdpt_net`):

```bash
docker run --rm --network gdpt_gdpt_net \
  -e DATABASE_URL="$DATABASE_URL" \
  -e DIRECT_URL="$DIRECT_URL" \
  "${BACKEND_IMAGE:-gdpt-chinh-phuoc-backend:latest}" \
  npx --yes prisma@6.5.0 db push --skip-generate
```

### 3.5 Operations & Monitoring

```bash
# List services and replica status
docker stack services gdpt

# Inspect tasks/containers
docker stack ps gdpt

# View logs
docker service logs -f gdpt_backend
docker service logs -f gdpt_frontend
docker service logs -f gdpt_postgres

# Scale services
docker service scale gdpt_backend=3 gdpt_frontend=3

# Rolling update after pushing a new image
docker service update --image <registry>/gdpt-chinh-phuoc-backend:latest gdpt_backend

# Remove stack (preserves gdpt_pgdata volume)
docker stack rm gdpt
```
