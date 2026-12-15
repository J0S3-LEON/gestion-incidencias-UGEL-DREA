# 11 · Pruebas de carga

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Comprobar con datos que el sistema soporta la carga esperada de la DREA Ayacucho y medir el efecto de la caché y del CDN:

- tiempos de respuesta (p95) y tasa de errores bajo carga normal y en un pico;
- diferencia entre respuestas servidas desde KV o CDN y consultas a D1;
- dónde aparece el primer cuello de botella.

Las pruebas se escriben con [k6](https://k6.io) en `tests/load/` y sus resultados se guardan en `tests/load/resultados/` para el informe final (criterio 13).

## 2. Carga de referencia

| Dato                                                        | Valor estimado           |
| ----------------------------------------------------------- | ------------------------ |
| UGEL de la región                                           | 11                       |
| Instituciones educativas                                    | ≈ 4 000                  |
| Usuarios con cuenta (directores, especialistas, UGEL, DREA) | ≈ 5 000                  |
| Usuarios simultáneos en horario de oficina                  | 50 (normal) · 150 (pico) |

Un usuario real hace una acción cada pocos segundos. Por eso cada usuario virtual (VU) espera de 1 a 3 s entre iteraciones.

## 3. Escenarios

Todos están en `tests/load/publico.js` y se eligen con `-e ESCENARIO=…`. Cada iteración simula la entrada de un visitante:

1. página principal (SPA, servida por el CDN);
2. el JavaScript principal (asset con hash, CDN);
3. `GET /api/publico/servicios` (catálogo, caché KV + `Cache-Control`);
4. `GET /api/publico/ugel` (caché KV);
5. `GET /api/health` (Worker + consulta a D1, sin caché);
6. `GET /api/me` sin sesión (Worker + middleware de autenticación, responde 401).

| Escenario | VUs                        | Duración | Para qué                                       |
| --------- | -------------------------- | -------- | ---------------------------------------------- |
| `humo`    | 1                          | 30 s     | Que los scripts y el entorno funcionan         |
| `carga`   | 0 → 50, se mantiene 3 min  | 5 min    | Carga normal esperada                          |
| `pico`    | 0 → 150, se mantiene 1 min | 3 min    | Pico (inicio de año escolar, cierre de plazos) |

`tests/load/autenticado.js` (opcional) usa el token de una sesión real (`-e TOKEN=…`, 20 VUs, 2 min) para medir lecturas con sesión: `/api/me`, la bandeja de solicitudes, el contador de notificaciones y los reportes.

**Lo que no se prueba en producción:**

- escrituras: crearían datos falsos en la base real;
- endpoints con IA: consumen la cuota diaria de Workers AI;
- subida de evidencias.

Esas rutas ya tienen pruebas de integración (Vitest).

## 4. Umbrales de aceptación

| Métrica                                            | Umbral     |
| -------------------------------------------------- | ---------- |
| Peticiones fallidas (`http_req_failed`)            | < 1 %      |
| Checks correctos                                   | > 99 %     |
| p95 de la API (`tipo:api`)                         | < 800 ms   |
| p95 de contenido estático (`tipo:estatico`)        | < 500 ms   |
| p95 de lecturas con sesión (escenario autenticado) | < 1 200 ms |

Si un umbral falla, k6 termina con código distinto de 0 y el resultado se marca como no aprobado.

## 5. Presupuesto en el plan gratuito de Cloudflare

Los assets estáticos no invocan el Worker. Solo cuentan las rutas `/api/*`: 4 por iteración, unas 1,6 por segundo y por VU.

| Escenario | Peticiones al Worker (aprox.) | Límite diario gratuito |
| --------- | ----------------------------- | ---------------------- |
| `humo`    | 60                            |                        |
| `carga`   | ≈ 20 000                      | 100 000 peticiones     |
| `pico`    | ≈ 30 000                      |                        |

Ejecutar los tres escenarios el mismo día deja margen para el uso normal. **No se deben repetir `carga` y `pico` varias veces el mismo día.** Con el plan gratuito, al pasar el límite el Worker responde con error hasta las 00:00 UTC.

Las lecturas de KV y D1 de estas pruebas quedan muy por debajo de sus límites diarios.

## 6. Ejecución y resultados

```bash
npm run carga:humo      # siempre primero
npm run carga:normal
npm run carga:pico
k6 run -e TOKEN=<token> tests/load/autenticado.js   # opcional
```

Por defecto apuntan a `https://drea.jleonlab.online`; `-e BASE_URL=…` cambia el destino.

Cada ejecución guarda en `tests/load/resultados/`:

- `<escenario>-<fecha>.json`, el resumen completo de k6;
- `<escenario>-<fecha>.md`, una tabla con p50, p95, p99, errores y si cumplió cada umbral, para pegar en el informe.

## 7. Fuera del alcance

- Pruebas de resistencia de varias horas (_soak_) y de ruptura: excederían el plan gratuito.
- Carga distribuida desde varias regiones (k6 Cloud).
- Pruebas de carga de escritura contra producción.
