# 05 · Solicitudes e incidencias

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Cubrir el núcleo del sistema: "Registrar solicitudes, consultas, quejas e incidencias de las instituciones educativas, derivarlas al responsable y hacer seguimiento hasta su atención". Cada pedido se registra sobre un servicio del catálogo (spec 04), que fija su tipo, prioridad, área, plazo y quién lo atiende primero.

## 2. Actores y alcance

| Actor        | Ve                                       | Puede                                                                                                               |
| ------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| DOCENTE      | Sus propias solicitudes                  | Registrar para su institución, subsanar observaciones, cerrar o reabrir, anular las suyas.                          |
| DIRECTOR     | Las de su institución                    | Lo mismo que el docente, sobre todas las de su institución.                                                         |
| ESPECIALISTA | Las de su UGEL y las que tiene asignadas | Registrar para una institución de su UGEL. Atender las asignadas: iniciar, observar, responder y escalar a la DREA. |
| UGEL         | Las de su UGEL                           | Todo lo del especialista, y además derivar (asignar responsable) y anular las de instancia UGEL.                    |
| DREA, ADMIN  | Todas                                    | Registrar para cualquier institución, derivar y anular cualquiera, y atender las asignadas.                         |

El **solicitante** es quien la registró o, si es director, cualquier director de esa institución. El **responsable** es el usuario asignado al derivar. El **gestor** es el usuario UGEL de esa UGEL cuando la instancia es UGEL, o cualquier DREA o ADMIN.

## 3. Flujo de estados

```
REGISTRADA ──derivar──► DERIVADA ──iniciar──► EN_ATENCION ──atender──► ATENDIDA ──cerrar──► CERRADA
     │                     │                    │   ▲                     │
     │                     │                observar subsanar           reabrir ──► EN_ATENCION
     │                     │                    ▼   │
     └──anular──► ANULADA ◄┘                 OBSERVADA
escalar (instancia UGEL → DREA): vuelve a REGISTRADA, sin responsable
```

| Acción   | Quién                     | Desde                                        | Hacia       | Exige                            |
| -------- | ------------------------- | -------------------------------------------- | ----------- | -------------------------------- |
| derivar  | gestor                    | REGISTRADA, DERIVADA, EN_ATENCION, OBSERVADA | DERIVADA    | responsable válido               |
| escalar  | gestor UGEL o responsable | cualquiera no final, si la instancia es UGEL | REGISTRADA  | comentario                       |
| iniciar  | responsable               | DERIVADA                                     | EN_ATENCION | —                                |
| observar | responsable               | EN_ATENCION                                  | OBSERVADA   | comentario (qué falta)           |
| atender  | responsable               | EN_ATENCION                                  | ATENDIDA    | respuesta                        |
| subsanar | solicitante               | OBSERVADA                                    | EN_ATENCION | comentario                       |
| cerrar   | solicitante               | ATENDIDA                                     | CERRADA     | satisfacción de 1 a 5            |
| reabrir  | solicitante               | ATENDIDA                                     | EN_ATENCION | comentario (por qué no conforme) |
| anular   | solicitante o gestor      | REGISTRADA, DERIVADA                         | ANULADA     | motivo                           |

Los estados finales son CERRADA y ANULADA. Una acción no permitida responde 403 si el usuario no tiene ese papel, o 409 si el estado no lo admite. El servidor devuelve en el detalle la lista de acciones que el usuario puede hacer, y la pantalla solo muestra esas.

Responsables válidos: para la instancia UGEL, un ESPECIALISTA o UGEL activo de esa UGEL; para la instancia DREA, un DREA o ADMIN activo.

## 4. Historias de usuario y criterios de aceptación

**HU-05.1 Registrar.** Como director o docente, quiero registrar un pedido sobre un servicio del catálogo.

- Datos: servicio (activo), asunto (5 a 150 caracteres), descripción (10 a 3 000) e institución. Para director y docente la institución es la suya; los demás eligen una institución activa de su alcance.
- Del servicio se copian tipo, prioridad, área e instancia. La UGEL se toma de la institución.
- La **fecha límite** se calcula sumando el plazo del servicio en días hábiles desde la fecha de registro (hora de Lima). No cuentan sábados, domingos ni los feriados nacionales del Perú, incluidos Jueves y Viernes Santo.
- Responde 201 con el código `SOL-AAAA-NNNNNN`. Si un dato no es válido, responde 400 con el detalle por campo.

**HU-05.2 Bandejas.** Lista paginada (20 por página) de las solicitudes visibles para el usuario, con búsqueda por código o asunto y filtros por estado y tipo. Vistas: _mis solicitudes_, _por derivar_ (REGISTRADA en la instancia del gestor), _asignadas a mí_ (no finales), _vencidas_ (fecha límite pasada y no atendida) y _todas_. Cada fila muestra un semáforo de plazo: verde, ámbar si vence en 2 días o menos, y rojo si está vencida.

**HU-05.3 Detalle e historial.** El detalle muestra los datos, la respuesta, el historial de acciones (quién, cuándo, comentario) y las acciones permitidas. Fuera del alcance responde 404.

**HU-05.4 Derivar y escalar.** El gestor asigna un responsable válido y puede cambiar la prioridad. El responsable o el gestor UGEL pueden escalar a la DREA cuando el caso excede a la UGEL.

**HU-05.5 Atender.** El responsable inicia la atención, observa si falta información y responde. El solicitante subsana, y al recibir la respuesta la cierra calificando su satisfacción (1 a 5) o la reabre si no está conforme.

**HU-05.6 Anular.** El solicitante o el gestor anulan una solicitud que aún no está en atención, indicando el motivo.

**HU-05.7 Exportar.** Excel y PDF de la vista actual con sus filtros, hasta 5 000 filas.

Cada acción queda en `solicitud_historial` (acción, estado antes y después, usuario, comentario y detalle), que sirve como auditoría de la solicitud.

## 5. Modelo de datos

Las tablas `solicitud` y `solicitud_historial` ya existen (migración 0001). La migración `0007_flujo_solicitudes.sql` agrega:

- `solicitud.instancia` (UGEL o DREA), `solicitud.respuesta` y `solicitud.atendido_en`.
- `solicitud_historial.accion` y `solicitud_historial.detalle` (JSON).
- Índices para las bandejas: `(instancia, estado, ugel_id)`, `(solicitante_id, estado)` y `(fecha_limite, estado)`.

## 6. API

| Método | Ruta                                               | Descripción                                                                                                                                                                                                                                                      |
| ------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/solicitudes?vista=&estado=&tipo=&q=&pagina=` | Bandeja                                                                                                                                                                                                                                                          |
| GET    | `/api/solicitudes/exportar?…`                      | Filas para exportar                                                                                                                                                                                                                                              |
| POST   | `/api/solicitudes`                                 | `{ servicio_id, asunto, descripcion, institucion_id? }`                                                                                                                                                                                                          |
| GET    | `/api/solicitudes/:id`                             | Detalle, historial y acciones permitidas                                                                                                                                                                                                                         |
| GET    | `/api/solicitudes/:id/responsables`                | Candidatos para derivar                                                                                                                                                                                                                                          |
| POST   | `/api/solicitudes/:id/:accion`                     | `derivar { responsable_id, prioridad?, comentario? }`, `escalar { comentario }`, `iniciar`, `observar { comentario }`, `atender { respuesta }`, `subsanar { comentario }`, `cerrar { satisfaccion, comentario? }`, `reabrir { comentario }`, `anular { motivo }` |

## 7. Pantallas

Menú → **Solicitudes**, para todos los roles: pestañas con las vistas que le corresponden a cada uno, botón _Nueva solicitud_ (elige el servicio y muestra su plazo y requisitos), tabla con estado y semáforo, y un panel de detalle con el historial y los botones de las acciones permitidas.

## 8. Fuera del alcance del MVP

- Adjuntos: los cubre la spec 08 (evidencias en R2).
- Notificaciones y comentarios sin cambio de estado: spec 06.
- Plazos suspendidos mientras la solicitud está observada.
- Feriados regionales y días no laborables decretados de último momento.
