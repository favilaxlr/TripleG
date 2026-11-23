# Triple G Landscaping and Irrigation LLC

Ecosistema digital desacoplado (monorepo de carpetas) para el sitio web, panel admin y app móvil, conectados a la misma API.

## Estructura

| Carpeta | Stack | Rol |
|---------|-------|-----|
| `backend/` | Node.js + Express + TypeScript + MongoDB/Mongoose | API centralizada + JWT |
| `frontend/` | Next.js (App Router) + Tailwind + Shadcn-ready | Landing pública + `/admin` |
| `appmovil/` | Expo (Router) + NativeWind | App iOS/Android por rol |

## Identidad visual

- Primario: `#0B3B24`
- Acento / CTA: `#65A30D`
- Fondos: `#FFFFFF` / `#F4F6F8`
- Textos: `#111827` / `#4B5563`
- Bordes: `1px solid #E5E7EB`

## Backend (Paso 2)

Requiere MongoDB en `mongodb://127.0.0.1:27017/triple-g`.

Si el servicio Windows `MongoDB` no arranca, usa API + Mongo en memoria (recomendado en este entorno):

```bash
cd backend
npm install
npm run dev:memory   # API en :4000 con seed automático
```

Verificación automática del flujo completo (sin Mongo de sistema):

```bash
cd backend
npm run e2e
```

Con MongoDB de sistema saludable:

```powershell
# Como administrador
Start-Service MongoDB
```

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

### Usuarios seed

| Rol | Email | Password |
|-----|-------|----------|
| ADMIN | `admin@tripleg.com` | `Admin123!` |
| TECH | `tech@tripleg.com` | `Tech123!` |
| CLIENT | `client@tripleg.com` | `Client123!` |

### API (base `http://localhost:4000/api`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/health` | — | Health check |
| POST | `/auth/register` | opcional | Registro (ADMIN puede crear TECH/ADMIN) |
| POST | `/auth/login` | — | Login JWT |
| GET | `/auth/me` | JWT | Usuario actual |
| PATCH | `/auth/push-token` | JWT | Guardar push token |
| GET | `/services` | opcional | Listar servicios activos |
| GET | `/services/:idOrSlug` | opcional | Detalle servicio |
| POST/PATCH/DELETE | `/services` | ADMIN | CRUD servicios |
| POST | `/quotes` | opcional | Cotización (+ `images` multipart) |
| GET/PATCH | `/quotes` | ADMIN/CLIENT | Listar / actualizar |
| POST | `/quotes/:id/convert` | ADMIN | Cotización → WorkOrder |
| GET | `/admin/stats` | ADMIN | Métricas dashboard |
| GET/POST/PATCH | `/work-orders` | según rol | Órdenes de trabajo |
| POST | `/work-orders/:id/check-in` | TECH | Check-in en sitio |
| POST | `/work-orders/:id/check-out` | TECH | Check-out / completar |
| POST | `/work-orders/:id/photos/:kind` | TECH/ADMIN | `before` \| `after` |

Fotos servidas en `/uploads/...`.

### Frontend (Paso 3)

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

- Landing: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin) (`admin@tripleg.com` / `Admin123!`)

Rutas admin: `/admin` · `/admin/quotes` · `/admin/schedule` · `/admin/evidence`

### App móvil (Paso 4)

```bash
cd appmovil
cp .env.example .env   # en dispositivo físico: IP de tu PC
npm install
npm start
```

Login por rol (seed):

| Rol | Email | Password | Vista |
|-----|-------|----------|-------|
| CLIENT | `client@tripleg.com` | `Client123!` | Servicio, solicitar/fuga, Mi Jardín, plan |
| TECH | `tech@tripleg.com` | `Tech123!` | Órdenes del día, Maps/Waze, check-in/out, fotos |

Emulador Android usa `10.0.2.2:4000` por defecto. En dispositivo físico configura `appmovil/.env` con la IP de tu PC (ya hay ejemplo con la LAN detectada) y reinicia Expo (`npm start -c`).

## Roadmap

1. ~~Paso 1: scaffolding + tokens de marca~~
2. ~~Paso 2: modelos, JWT, CRUD, uploads, `seed.ts`~~
3. ~~Paso 3: landing estilo GE + panel `/admin`~~
4. ~~Paso 4: pantallas CLIENT/TECH en Expo conectadas a la API~~
