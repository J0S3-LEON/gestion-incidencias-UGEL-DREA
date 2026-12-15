# Especificaciones (Spec-Driven Development)

Cada módulo tiene una especificación antes de implementarse. El código sigue a la spec. Si algo cambia, primero se actualiza la spec.

Plantilla por módulo (`NN-modulo.md`):

1. **Objetivo**: qué problema resuelve
2. **Actores y permisos**: qué roles pueden hacer qué
3. **Historias de usuario y criterios de aceptación**
4. **Modelo de datos**: tablas o columnas de `migrations/`
5. **API**: endpoints, request y response, errores
6. **Pantallas**
7. **Fuera de alcance del MVP**

Módulos previstos (según la propuesta):

- [ ] 00-arquitectura-y-nfr
- [x] 01-solicitud-acceso + ampliación 1.1 (anular, reactivar, revertir, historial, exportar)
- [x] 02-gestion-usuarios (`02-gestion-usuarios.md`)
- [x] 03-estructura-institucional (`03-estructura-institucional.md`: UGEL, II.EE., áreas, importación CSV)
- [x] 04-servicios (`04-servicios.md`: catálogo con tipo, instancia, plazo en días hábiles, área y prioridad; contexto del asistente)
- [x] 05-solicitudes-incidencias (`05-solicitudes-incidencias.md`: registro, flujo de estados, derivación, escalamiento, días hábiles)
- [x] 06-seguimiento-notificaciones (`06-seguimiento-notificaciones.md`: avisos por acción, comentarios, resumen y recordatorios por cron)
- [x] 07-actividades-supervision (`07-actividades-supervision.md`: agenda, ejecución con resultados y compromisos)
- [x] 08-evidencias (`08-evidencias.md`: adjuntos en R2 para solicitudes y actividades, con validación de firma)
- [x] 09-reportes-exportacion (`09-reportes-exportacion.md`: indicadores con caché KV, tablero y exportación multihoja)
- [x] 10-asistente-ia (`10-asistente-ia.md`: chat con contexto propio, sugerencia de servicio, resumen de solicitudes, cuotas)
- [x] 11-pruebas-de-carga (`11-pruebas-de-carga.md`: k6 con escenarios humo, carga y pico; umbrales y presupuesto del plan gratuito)

## Criterios del docente y dónde se cubren

| N°  | Criterio                        | Evidencia en el proyecto                                                   |
| --- | ------------------------------- | -------------------------------------------------------------------------- |
| 1   | Problema y requerimientos       | `docs/specs/00-*` (a partir de la propuesta)                               |
| 2   | Análisis y diseño               | Casos de uso, modelo de datos, specs por módulo                            |
| 3   | Arquitectura alto y bajo nivel  | `docs/arquitectura.md`: diagramas C4 (contexto, contenedores, componentes) |
| 4   | Desarrollo basado en SDD        | Esta carpeta: una spec antes de cada módulo                                |
| 5   | Pruebas unitarias e integración | Vitest + `@cloudflare/vitest-pool-workers` (API contra D1 local)           |
| 6   | Pruebas E2E                     | Playwright sobre los flujos principales                                    |
| 7   | UI/UX                           | Diseño responsive; capturas en el informe                                  |
| 8   | Escalabilidad frontend/backend  | Workers serverless en el edge, SPA en el CDN                               |
| 9   | Escalabilidad de BD             | D1 con índices, paginación, réplicas de lectura (Sessions API)             |
| 10  | Dominio, DNS y CDN              | `jleonlab.online` en Cloudflare DNS, subdominio para el sistema            |
| 11  | Caché                           | KV + Cache API para catálogos y reportes; assets en el CDN                 |
| 12  | CI/CD                           | `.github/workflows/ci.yml`                                                 |
| 13  | Pruebas de carga k6             | `tests/load/*.js` + resultados en el informe                               |
| 14  | Código y BD                     | Este repositorio + `migrations/`                                           |
| 15  | Informe final                   | `docs/informe/`                                                            |
| 16  | Presentación                    | —                                                                          |
