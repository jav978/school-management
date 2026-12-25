# 11. Protocolo de Despliegue — VPS con Subdominios (Docker + Caddy) y AWS Amplify Gen 3

**Proyecto:** `school-management` (U.E. Colegio "Santa Luisa")  
**Actualizado:** 25 de diciembre de 2026

Este protocolo cubre los **dos modelos oficiales de producción** soportados por la plataforma:
- **Modelo A (Self-Hosted Económico / Multi-Colegio):** VPS Linux Ubuntu 24.04 LTS + Docker Compose + Caddy v2 (TLS automático y subdominios).
- **Modelo B (Cloud Serverless Administrado — Activo en Preview):** AWS Amplify Gen 3 + Managed PostgreSQL 16.

---

## Parte A · Despliegue en VPS Linux con Subdominios y HTTPS Automático (Caddy v2)

### 1. Requisitos Mínimos del VPS
- **SO:** Ubuntu 24.04 LTS (64-bit).
- **Recursos recomendados (Colegio 250–800 estudiantes):** 4 vCPU, 8 GB RAM, 80 GB NVMe SSD (Hetzner CX32 / DigitalOcean / Contabo, `$12–$24/mes`).
- **Puertos abiertos en Firewall (`ufw`):** `22/tcp` (SSH con llave), `80/tcp` (HTTP -> redirección HTTPS), `443/tcp` (HTTPS/HTTP3). Bloquear externamente `5432` (PostgreSQL), `6379` (Redis), `3001` y `3031`.

### 2. Configuración DNS (Subdominios)
En el proveedor DNS del dominio institucional (ej. Cloudflare, Namecheap, Route53):

| Tipo | Nombre / Subdominio | Destino | Propósito |
| :---: | :--- | :--- | :--- |
| `A` | `gestion.colegiosantaluisa.edu.ve` | `<IP_PUBLICA_VPS>` | Aplicación Web (Nuxt 4 SSR + Proxy `/api/*`) |
| `A` | `api.colegiosantaluisa.edu.ve` | `<IP_PUBLICA_VPS>` | Endpoint directo opcional API / Webhooks |

### 3. Preparación del Servidor (Una sola vez)
```bash
# 1. Actualizar sistema e instalar Docker + Compose + UFW
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. Firewall estricto
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# 3. Clonar repositorio en /opt/school-management
sudo mkdir -p /opt/school-management && sudo chown $USER:$USER /opt/school-management
git clone git@github.com:jav978/school-management.git /opt/school-management
cd /opt/school-management
```

### 4. Variables de Entorno de Producción (`backend/.env`)
```env
NODE_ENV=production
PORT=3031
DATABASE_URL=postgres://postgres:<CLAVE_FUERTE_PG>@postgres_db:5432/school_management_db
JWT_SECRET=<SECRETO_64_HEX_OPENSSL>
TELEGRAM_BOT_TOKEN=<TOKEN_BOTFATHER_SANTALUISAAUTHBOT>
TELEGRAM_BOT_USERNAME=SantaLuisaAuthBot
FRONTEND_URL=https://gestion.colegiosantaluisa.edu.ve
```

> [!CAUTION]
> Nunca subir `.env` ni tokens reales a Git. Genere secretos con `openssl rand -hex 32` y proteja el archivo con `chmod 600 backend/.env`.

### 5. Reverse Proxy HTTPS Automático (`Caddyfile`)
Caddy v2 emite y renueva automáticamente los certificados Let's Encrypt TLS sin configuración manual de Certbot:

```caddyfile
gestion.colegiosantaluisa.edu.ve {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Frame-Options "SAMEORIGIN"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
    }
    reverse_proxy frontend:3001
}

api.colegiosantaluisa.edu.ve {
    encode zstd gzip
    reverse_proxy backend:3031
}
```

### 6. Arranque, Migraciones y Backups Automatizados (Cron)
```bash
# Levantar contenedores en segundo plano
docker compose up -d --build

# Aplicar migraciones SQL ordenadas e idempotentes
for f in $(ls backend/migrations/*.sql | sort); do
  docker exec -i postgres_db psql -U postgres -d school_management_db -v ON_ERROR_STOP=1 < "$f"
done

# Verificar salud y generación de PDF vectorial
curl -fsS https://gestion.colegiosantaluisa.edu.ve/api/health
```

**Cron de respaldo diario encriptado (3:00 AM VET -> retención 30 días + copia opcional a S3/Backblaze B2):**
```cron
0 3 * * * docker exec postgres_db pg_dump -U postgres -Fc school_management_db > /opt/backups/santa_luisa_$(date +\%F).dump && find /opt/backups -name "*.dump" -mtime +30 -delete
```

---

## Parte B · Despliegue Cloud en AWS Amplify Gen 3 (`preview`)

### 1. Topología Activa
- **Backend App:** `school-management-api` (`https://preview-zewr--school-management-api.amplify.app`) — Node.js + Managed PostgreSQL 16 (Plan Basic `$0/mes`).
- **Frontend App:** `school-management` (`https://preview-aiq6--school-management.amplify.app`) — Nuxt 4 SSR con proxy `/api/*` apuntando al backend.

### 2. Comando de Despliegue Secuencial Oficial
> [!IMPORTANT]
> Desplegar siempre **secuencialmente** (`backend` primero, luego `frontend`) para evitar saturación de carga de artefactos. **Nunca** desplegar a `-e production` sin autorización expresa de Dirección.

```bash
export PATH="$HOME/.local/bin:$PATH"

# 1. Desplegar Backend (aplica automáticamente migraciones en backend/migrations/*.sql)
cd /home/jav978/Documentos/Desarrollo2026/Aplicaciones/school-management/backend
aws amplifygen3 deploy -e preview --region us-east-1

# 2. Desplegar Frontend (solo tras confirmar backend LIVE)
cd /home/jav978/Documentos/Desarrollo2026/Aplicaciones/school-management/frontend
aws amplifygen3 deploy -e preview --region us-east-1
```

### 3. Lista de Verificación Post-Despliegue (Smoke Test)
1. `GET /api/health` -> `200 OK` + conexión PostgreSQL activa.
2. `POST /api/authentication` -> Login correo + validación 2FA Telegram.
3. `GET /api/schedules?view=teacher_media` -> `200 OK` con `media_hours = 24`, `primaria_hours = 10` y `homeroom_class = 3er Año`.
4. `GET /api/reports-pdf/schedule?view=blank_media` -> `200 OK`, `Content-Type: application/pdf`, cabecera `%PDF-1.`.
5. `GET /api/payments` con token docente -> **`403 Forbidden`** confirmado.
