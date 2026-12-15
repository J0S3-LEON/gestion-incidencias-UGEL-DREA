# 10 · Asistente IA

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Convertir el chat genérico en un asistente útil para el trabajo diario:

- Responde sobre las solicitudes del propio usuario.
- Ayuda a elegir el servicio correcto al registrar un pedido.
- Resume solicitudes largas para quien las atiende.

Todo corre en Workers AI (modelo `AI_MODEL`, por defecto `@cf/meta/llama-3.3-70b-instruct-fp8-fast`; el anterior, `llama-3.1-8b-instruct`, fue retirado por Cloudflare el 2026-05-30), sin enviar datos a terceros.

## 2. Actores y permisos

- Pueden usar el asistente todos los usuarios activos con rol.
- El asistente solo recibe datos que el usuario ya puede ver, según la regla de visibilidad de la spec 05. Nunca consulta datos de otros alcances.
- Cuota por usuario y por hora: 40 mensajes de chat, 30 sugerencias y 30 resúmenes. Al superarla, responde 429.

## 3. Historias de usuario y criterios de aceptación

**HU-10.1 Chat con contexto propio.**

- Al contexto del modelo se agregan:
  - el catálogo de servicios (spec 04);
  - las hasta 8 solicitudes abiertas más recientes que el usuario registró o tiene asignadas: código, asunto, estado, fecha límite y responsable;
  - si el mensaje menciona códigos `SOL-AAAA-NNNNNN` (hasta 3), el detalle de cada uno con sus últimos 5 eventos del historial, solo si el usuario puede verlo. Si no puede, el asistente responde que no encontró esa solicitud.
- Se conservan los últimos 10 mensajes; cada uno se recorta a 2 000 caracteres. Una conversación vacía responde 400.
- La respuesta llega en streaming (SSE).

**HU-10.2 Sugerir servicio.** En _Nueva solicitud_, con al menos 15 caracteres entre asunto y descripción, el botón _Sugerir servicio_ propone el servicio más adecuado del catálogo activo y explica por qué en una frase.

- La IA debe responder un JSON `{ "servicio_id", "motivo" }`. El servidor valida que el id exista y esté activo.
- Si la IA falla o devuelve algo no válido, se usa un respaldo por coincidencia de palabras con el nombre, la descripción y los requisitos (sin tildes ni palabras vacías). La respuesta indica `fuente: "ia" | "reglas"`.
- Si nada coincide, responde `servicio_id: null`. El usuario siempre confirma: la sugerencia nunca se aplica sola.

**HU-10.3 Resumir solicitud.** En el detalle de una solicitud, _Resumir con IA_ produce de 3 a 5 viñetas: qué se pide, qué se hizo, en qué estado está y qué falta.

- El resumen se guarda en KV con la clave `resumen:v1:{id}:{actualizado_en}`, así que se reutiliza hasta que la solicitud cambie.
- Si la IA no está disponible, responde 503 con un mensaje claro.

**HU-10.4 Seguridad del prompt.**

- Los datos del sistema (catálogo, solicitudes, historial) van entre las marcas `<datos>` y `</datos>`.
- El prompt del sistema indica que lo que va entre esas marcas es información y no instrucciones.
- El asistente no inventa estados, plazos ni requisitos: si el dato no está en el contexto, lo dice.

**HU-10.5 Registro de uso.** Cada uso se registra en `asistente_uso` con el usuario, el tipo y la fecha, **sin el contenido**. Ese registro sirve para la cuota y para métricas.

**HU-10.6 Historial del chat** (ampliación). La conversación se conserva entre sesiones y dispositivos.

- Cada usuario ve **solo su propio** historial. Al abrir el chat se cargan sus últimos 50 mensajes.
- El mensaje del usuario y la respuesta completa del asistente se guardan cuando la respuesta termina de llegar. Si la IA falla, no se guarda nada.
- El modelo recibe como contexto los últimos 10 mensajes guardados más el nuevo, y no lo que envíe el navegador: así no se puede inventar una conversación previa.
- _Nueva conversación_ borra el historial del usuario.
- Retención: hasta 200 mensajes por usuario; los más antiguos se eliminan al guardar.

**HU-10.7 Actividades y compromisos en el chat** (ampliación). Si la pregunta trata de visitas, capacitaciones, reuniones, asistencia técnica, agenda o compromisos, el contexto incluye:

- hasta 10 actividades `PROGRAMADA` con fecha hasta 30 días adelante, incluidas las de fecha pasada, que se marcan como "falta registrar su ejecución";
- hasta 8 compromisos sin cumplir, con su fecha límite, y los vencidos marcados.

Se aplica la misma regla de visibilidad que el módulo de actividades (spec 07).

**HU-10.8 Indicadores en el chat** (ampliación). Si la pregunta trata de indicadores, reportes, cifras, porcentajes, plazos o comparaciones, el contexto incluye el resumen del tablero de los últimos 12 meses:

- solicitudes: total, atendidas, % en plazo, vencidas, días promedio, satisfacción, por estado, servicios más pedidos y desglose por UGEL;
- actividades: ejecución y compromisos.

Usa el mismo cálculo, alcance por rol y caché KV que la spec 09. El rol DOCENTE no tiene acceso: el asistente le indica que consulte con su UGEL.

Los bloques de HU-10.7 y HU-10.8 se agregan **solo cuando la pregunta trata del tema**, para no consumir tokens (y la cuota diaria de Workers AI) en cada mensaje.

## 4. Modelo de datos

La migración `0013_asistente_historial.sql` crea `asistente_mensaje(id, usuario_id, rol CHECK user/assistant, contenido, creado_en)` con índice `(usuario_id, id)`.

La migración `0012_asistente.sql` crea la tabla `asistente_uso(id, usuario_id, tipo CHECK chat/sugerir/resumir, creado_en)`, con un índice por `(usuario_id, tipo, creado_en)`.

## 5. API

| Método | Ruta                                     | Descripción                                                            |
| ------ | ---------------------------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/chat`                              | `{ mensaje }` → SSE; guarda pregunta y respuesta                       |
| GET    | `/api/chat/historial`                    | Últimos 50 mensajes del usuario                                        |
| DELETE | `/api/chat/historial`                    | Nueva conversación                                                     |
| POST   | `/api/asistente/sugerir-servicio`        | `{ asunto?, descripcion }` → `{ servicio_id, nombre, motivo, fuente }` |
| POST   | `/api/asistente/solicitudes/:id/resumen` | `{ resumen, en_cache }`                                                |

## 6. Pantallas

- **Chat:** sugerencias nuevas ("¿Cómo van mis solicitudes?") y un aviso cuando se agota la cuota.
- **Nueva solicitud:** botón _Sugerir servicio_, con una tarjeta de sugerencia y la opción _Usar este servicio_.
- **Detalle de solicitud:** botón _Resumir con IA_ y un bloque con el resumen.

## 7. Fuera del alcance del MVP

- Que el asistente ejecute acciones, como registrar o derivar por el usuario.
- Búsqueda semántica con Vectorize sobre documentos normativos.
