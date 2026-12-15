# 06 · Seguimiento y notificaciones

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Que nadie tenga que entrar a revisar la bandeja para enterarse de que una solicitud le toca. Cada cambio de la spec 05 avisa dentro del sistema a quien debe actuar. Solicitante y responsable pueden conversar sobre la solicitud sin cambiar su estado. Cada usuario ve en el inicio un resumen de lo que tiene pendiente, y el sistema recuerda los plazos por vencer.

## 2. Actores y permisos

- Las notificaciones solo las ve su destinatario. Nadie se avisa a sí mismo de lo que hizo.
- Comentan quienes pueden ver la solicitud (spec 05, sección 2), mientras no esté anulada.
- El resumen respeta el alcance de cada rol: es la misma regla de visibilidad de la spec 05.

## 3. Historias de usuario y criterios de aceptación

**HU-06.1 Avisos automáticos.** Cada acción avisa a quien le toca actuar o enterarse:

| Evento            | Se avisa a                                                                     |
| ----------------- | ------------------------------------------------------------------------------ |
| registrar         | Gestores de la instancia: usuarios UGEL de esa UGEL, o DREA si atiende la DREA |
| derivar           | Responsable asignado y solicitante                                             |
| escalar           | Usuarios DREA y solicitante                                                    |
| iniciar           | Solicitante                                                                    |
| observar          | Solicitante (y directores de la institución)                                   |
| subsanar, reabrir | Responsable                                                                    |
| atender           | Solicitante (y directores de la institución)                                   |
| cerrar            | Responsable                                                                    |
| anular            | Solicitante y responsable                                                      |
| comentar          | Solicitante y responsable                                                      |

- El mensaje incluye el código y el asunto, y enlaza al detalle (`#solicitudes/ID`).
- Los avisos se escriben en el mismo lote que el cambio de estado: si el cambio no ocurre, no hay aviso.

**HU-06.2 Bandeja de notificaciones.** Una campana en la cabecera muestra el número de no leídas (se refresca cada minuto) y las últimas 30. Al abrir una, se marca como leída y lleva a la solicitud. Hay un botón para marcar todas como leídas.

**HU-06.3 Comentarios.** En el detalle, quien puede ver la solicitud deja un comentario (de 2 a 2 000 caracteres). Queda en el historial como "comentó", sin cambiar el estado, y avisa a la otra parte.

**HU-06.4 Resumen de seguimiento.** El inicio muestra tarjetas con:

- _Por atender_: asignadas a mí y no finalizadas.
- _Por derivar_: solo para gestores.
- _Vencidas_ y _por vencer_ (2 días o menos), dentro de mi alcance.
- _Mis abiertas_: las que registré o, si soy director, las de mi institución.

Debajo, la distribución por estado. Cada tarjeta lleva a la bandeja con el filtro correspondiente.

**HU-06.5 Recordatorios de plazo.** Cada día hábil a las 8:00 (hora de Lima), un cron avisa al responsable de cada solicitud no atendida que vence ese día o al siguiente día hábil, y avisa de nuevo cuando ya venció. Es idempotente: no repite un recordatorio que ya se envió para esa solicitud y ese responsable, aunque el cron corra dos veces. Los fines de semana y feriados no corre.

## 4. Modelo de datos

La tabla `notificacion` ya existe. La migración `0008_notificaciones.sql` agrega:

- `notificacion.solicitud_id`, que permite enlazar y agrupar.
- `notificacion.tipo`: la acción que la generó, o `recordatorio`.
- El índice `(usuario_id, creado_en)` para listar las últimas.
- El índice `(solicitud_id, tipo)` para no repetir recordatorios.

Los comentarios se guardan en `solicitud_historial` con `accion = 'comentar'` y el estado sin cambios.

## 5. API

| Método | Ruta                               | Descripción                                      |
| ------ | ---------------------------------- | ------------------------------------------------ |
| GET    | `/api/notificaciones`              | `{ datos (últimas 30), no_leidas }`              |
| GET    | `/api/notificaciones/contador`     | `{ no_leidas }`: consulta liviana para el sondeo |
| POST   | `/api/notificaciones/:id/leer`     | Marca una como leída (solo si es propia)         |
| POST   | `/api/notificaciones/leer-todas`   | Marca todas como leídas                          |
| POST   | `/api/solicitudes/:id/comentarios` | `{ comentario }`                                 |
| GET    | `/api/solicitudes/resumen`         | Contadores del inicio                            |

El cron se programa en `wrangler.jsonc` (`triggers.crons = ["0 13 * * 1-5"]`, es decir, 8:00 en Lima) y lo atiende el `scheduled` del Worker.

## 6. Pantallas

- **Cabecera:** campana con contador y menú desplegable de notificaciones.
- **Inicio:** tarjetas de seguimiento y barras de distribución por estado.
- **Detalle de solicitud:** caja de comentario sobre el historial.

## 7. Fuera del alcance del MVP

- Correo electrónico, SMS o notificaciones push del navegador.
- Avisos en tiempo real por WebSocket: el sondeo de un minuto basta para el MVP.
- Preferencias de notificación por usuario.
