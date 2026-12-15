# gestion-incidencias-UGEL-DREA

Sistema de Gestión y Seguimiento de Servicios Educativos para la Dirección Regional de Educación de Ayacucho (DREA). Centraliza la información de las instituciones educativas, gestiona solicitudes e incidencias, hace seguimiento de actividades y genera reportes. MVP académico, pensado para al menos 5 000 usuarios y tráfico alto con arquitectura serverless.

## Arquitectura

| Capa                                  | Servicio                                                          |
| ------------------------------------- | ----------------------------------------------------------------- |
| Frontend (React + Vite)               | Cloudflare Workers, como assets estáticos                         |
| API (`/api/*`, Hono)                  | Cloudflare Workers                                                |
| Autenticación                         | Firebase Authentication (el Worker verifica el ID token con JWKS) |
| Base de datos relacional              | Cloudflare D1                                                     |
| Evidencias (actas, fotos, documentos) | Cloudflare R2                                                     |
| Caché y limitación de solicitudes     | Cloudflare KV                                                     |
| Asistente IA (chat)                   | Cloudflare Workers AI                                             |

Un solo Worker sirve el frontend y la API, así que todo queda bajo un mismo dominio y escala automáticamente.

```
src/          Frontend React
worker/       API (Hono) que corre en Cloudflare Workers
migrations/   Esquema SQL de D1
seed/         Datos de ejemplo
docs/specs/   Especificaciones (SDD)
```

## Puesta en marcha

Requisitos: Node 20+ y cuentas en Cloudflare y Firebase.

1. `npm install`
2. Copia `.env.example` a `.env` y llena los datos de la app web de Firebase.
3. En `wrangler.jsonc`, coloca el `FIREBASE_PROJECT_ID`.
4. `npx wrangler login`
5. Crea los recursos y pega sus ids en `wrangler.jsonc`:
   ```
   npx wrangler d1 create drea-db
   npx wrangler kv namespace create CACHE
   npx wrangler r2 bucket create drea-evidencias
   ```
6. Prepara la base local: `npm run db:migrate:local` y luego `npm run db:seed:local`
7. Inicia el entorno de desarrollo: `npm run dev`
8. Para desplegar: `npm run db:migrate:remote` y luego `npm run deploy`
