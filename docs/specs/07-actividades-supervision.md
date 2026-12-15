# 07 · Actividades de supervisión

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Planificar y registrar el trabajo de campo de la DREA y las UGEL: visitas de supervisión, capacitaciones, reuniones y asistencias técnicas a las instituciones educativas. Se registran sus resultados y los compromisos que asume la institución, y se hace seguimiento a su cumplimiento. Es la base de los indicadores de la spec 09, y las evidencias (actas, fotos) se adjuntan con la spec 08.

## 2. Actores y permisos

| Actor             | Ve                                        | Puede                                                                       |
| ----------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| ESPECIALISTA      | Las de su UGEL y las que tiene a su cargo | Programar actividades a su propio cargo y gestionar las suyas.              |
| UGEL              | Las de su UGEL                            | Programar y asignar a especialistas de su UGEL, y gestionar las de su UGEL. |
| DREA, ADMIN       | Todas                                     | Programar en cualquier UGEL o a nivel regional, y gestionar todas.          |
| DIRECTOR, DOCENTE | Las de su institución                     | Consultar las actividades, sus resultados y compromisos.                    |

_Gestionar_ incluye editar, reprogramar, ejecutar, cancelar y administrar compromisos. Pueden hacerlo el responsable de la actividad, el usuario UGEL de su UGEL, DREA y ADMIN.

## 3. Ciclo de vida

```
PROGRAMADA ──ejecutar (resultados, participantes, compromisos)──► EJECUTADA
     │ editar / reprogramar
     └──cancelar (motivo)──► CANCELADA
```

Solo se editan las actividades PROGRAMADA. Una vez ejecutada, solo se agregan compromisos o se marcan como cumplidos.

## 4. Historias de usuario y criterios de aceptación

**HU-07.1 Programar.** Como especialista, quiero programar una actividad.

- Datos: tipo (visita, capacitación, reunión o asistencia técnica), título (5 a 150 caracteres), objetivo (opcional, hasta 2 000) y fecha programada (hoy o posterior).
- Institución: obligatoria para visitas y asistencias técnicas; opcional para capacitaciones y reuniones.
- Responsable y, opcionalmente, la solicitud de la spec 05 que origina una asistencia técnica.
- La UGEL se toma de la institución. Si no hay institución, es la del usuario; DREA y ADMIN pueden dejarla vacía para una actividad regional.
- El responsable debe ser válido: ESPECIALISTA o UGEL de esa UGEL, o bien DREA o ADMIN. Un especialista solo programa a su propio cargo.
- Se avisa al responsable si lo asignó otra persona, y a los directores de la institución, con la fecha.

**HU-07.2 Agenda.** Vista de calendario mensual y vista de lista con filtros por tipo, estado, mes y texto. Las actividades programadas con fecha pasada se marcan como _pendientes de registro_.

**HU-07.3 Ejecutar.** El responsable registra la fecha de ejecución (no futura), los resultados (10 a 5 000 caracteres), el número de participantes y hasta 20 compromisos. Cada compromiso tiene descripción, responsable en la institución y fecha límite opcional.

**HU-07.4 Compromisos.** En una actividad ejecutada se pueden agregar compromisos y marcarlos como cumplidos o pendientes. El detalle muestra el avance: cumplidos sobre el total.

**HU-07.5 Reprogramar y cancelar.** Se puede cambiar la fecha o los datos mientras la actividad esté programada. Cancelar exige un motivo. Ambos cambios avisan a los directores de la institución.

**HU-07.6 Exportar.** Excel y PDF de la lista con sus filtros, hasta 5 000 filas.

Cada cambio queda en `auditoria` con la entidad `actividad`.

## 5. Modelo de datos

La tabla `actividad` existe desde la migración 0001. La migración `0009_actividades.sql` agrega:

- `actividad`: `objetivo`, `participantes`, `fecha_ejecucion`, `motivo_cancelacion`, `creado_por`, `solicitud_id` y `actualizado_en`.
- Índices por `(ugel_id, fecha_programada)` y `(institucion_id, fecha_programada)`.
- Nueva tabla `compromiso(id, actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en, creado_en)`, con índice por actividad.

Las columnas antiguas `compromisos` y `compromisos_cumplidos` (texto y contador) quedan sin uso: la tabla `compromiso` las reemplaza.

## 6. API

| Método | Ruta                                                      | Descripción                                                     |
| ------ | --------------------------------------------------------- | --------------------------------------------------------------- |
| GET    | `/api/actividades?desde=&hasta=&tipo=&estado=&q=&pagina=` | Lista (paginada) o rango del calendario                         |
| GET    | `/api/actividades/exportar?…`                             | Filas para exportar                                             |
| GET    | `/api/actividades/responsables?ugel_id=`                  | Candidatos a responsable                                        |
| POST   | `/api/actividades`                                        | Programar                                                       |
| GET    | `/api/actividades/:id`                                    | Detalle con compromisos y `puede_gestionar`                     |
| PATCH  | `/api/actividades/:id`                                    | Editar o reprogramar (solo PROGRAMADA)                          |
| POST   | `/api/actividades/:id/ejecutar`                           | `{ fecha_ejecucion, resultados, participantes, compromisos[] }` |
| POST   | `/api/actividades/:id/cancelar`                           | `{ motivo }`                                                    |
| POST   | `/api/actividades/:id/compromisos`                        | `{ descripcion, responsable?, fecha_limite? }`                  |
| PATCH  | `/api/actividades/:id/compromisos/:cid`                   | `{ cumplido }`                                                  |

## 7. Pantallas

Menú → **Actividades**: pestañas _Calendario_ (cuadrícula mensual con chips de color por tipo) y _Lista_ (tabla con filtros y exportación). Botón _Programar actividad_. Un panel de detalle permite ejecutar, cancelar, reprogramar y administrar los compromisos.

## 8. Fuera del alcance del MVP

- Actividades con varias instituciones o recurrentes.
- Fichas de monitoreo con rúbricas o instrumentos estructurados.
- Registro de asistencia nominal de los participantes.
