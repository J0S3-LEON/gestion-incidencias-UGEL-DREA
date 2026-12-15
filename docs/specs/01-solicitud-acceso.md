# 01 · Solicitud de acceso y activación de cuenta

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Que una persona sin cuenta pueda pedir acceso al sistema sin que el registro sea libre. El rol y la institución los decide un responsable, no el solicitante. Esto sigue el esquema funcional de la propuesta: "se cargan los usuarios y se asignan perfiles de acceso".

## 2. Actores y permisos

| Actor                  | Puede                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitante (sin sesión) | Enviar una solicitud de acceso. Ver la lista de UGEL.                                                                                                               |
| ADMIN, DREA            | Ver, aprobar y rechazar solicitudes de toda la región. Asignar cualquier rol, salvo ADMIN: solo un ADMIN puede crear otro ADMIN (evita la escalada de privilegios). |
| UGEL                   | Ver, aprobar y rechazar solicitudes de su UGEL. Solo asigna los roles DIRECTOR, DOCENTE o ESPECIALISTA.                                                             |
| Solicitante aprobado   | Activar su cuenta (Google o contraseña) e ingresar.                                                                                                                 |

## 3. Historias de usuario y criterios de aceptación

**HU-01.1 Solicitar acceso.** Como director o especialista sin cuenta, quiero pedir acceso desde el login para poder usar el sistema.

- El formulario pide nombres y apellidos, DNI (8 dígitos), correo, celular (9 dígitos, opcional), cargo solicitado (DIRECTOR, DOCENTE, ESPECIALISTA, UGEL, DREA), UGEL, y el código modular y nombre de la institución si el cargo es DIRECTOR o DOCENTE. También tiene un campo de motivo (opcional, máximo 500 caracteres).
- Si los datos son inválidos, responde 400 con el detalle de cada campo.
- Si el correo ya tiene un usuario activo o una solicitud PENDIENTE, responde 409 con un mensaje claro.
- Cada IP puede enviar como máximo 5 solicitudes por minuto. Pasado ese límite responde 429.
- Si todo es correcto, responde 201 con el código de la solicitud (`ACC-AAAA-NNNNNN`) y queda en estado PENDIENTE.

**HU-01.2 Revisar solicitudes.** Como responsable, quiero ver las solicitudes pendientes de mi ámbito.

- La lista se puede filtrar por estado y está paginada (20 por página), de la más reciente a la más antigua.
- Un usuario UGEL solo ve las solicitudes de su `ugel_id`.

**HU-01.3 Aprobar.** Como responsable, quiero aprobar una solicitud y asignar el rol.

- Al aprobar se elige el rol, la UGEL y, si el rol es DIRECTOR o DOCENTE, la institución. La institución puede ser una existente o una nueva creada con el código modular de la solicitud más el nivel y el distrito.
- Se crea el `usuario` (con `firebase_uid` vacío) y la solicitud pasa a APROBADA con quién la revisó y cuándo.
- Si un UGEL intenta asignar un rol distinto de DIRECTOR, DOCENTE o ESPECIALISTA, o actuar fuera de su UGEL, responde 403.
- Solo se pueden revisar solicitudes PENDIENTES. En cualquier otro estado responde 409.
- Todo queda registrado en `auditoria`.

**HU-01.4 Rechazar.** Al rechazar, el motivo es obligatorio. La solicitud pasa a RECHAZADA y queda en `auditoria`.

**HU-01.5 Activar la cuenta.** Como solicitante aprobado, quiero entrar por primera vez.

- Con Google, el ingreso es directo (Google entrega el correo ya verificado).
- Con contraseña: "Activar cuenta" crea la cuenta en Firebase y envía un correo de verificación. Hasta verificarlo, el sistema no vincula la cuenta.
- La vinculación por correo **solo** ocurre si el token tiene `email_verified = true`. Esto impide que alguien ocupe el perfil de otra persona registrando su correo.
- Hay un enlace "¿Olvidaste tu contraseña?" para restablecerla.

## 4. Modelo de datos

Tabla nueva `solicitud_acceso` en `migrations/0002_solicitud_acceso.sql`. Tiene índices por `(estado, creado_en)`, `(ugel_id, estado)` y `email`, y un índice único parcial que permite una sola solicitud PENDIENTE por correo.

## 5. API

| Método | Ruta                                            | Acceso                            | Descripción                                                                   |
| ------ | ----------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/api/publico/ugel`                             | Público (caché KV de 1 h)         | Lista de UGEL para el formulario                                              |
| POST   | `/api/publico/solicitudes-acceso`               | Público con límite de solicitudes | Crea la solicitud (HU-01.1)                                                   |
| GET    | `/api/admin/solicitudes-acceso?estado=&pagina=` | ADMIN, DREA, UGEL                 | Lista (HU-01.2)                                                               |
| POST   | `/api/admin/solicitudes-acceso/:id/aprobar`     | ADMIN, DREA, UGEL                 | `{ rol, ugel_id, institucion_id? , nueva_institucion?: { nivel, distrito } }` |
| POST   | `/api/admin/solicitudes-acceso/:id/rechazar`    | ADMIN, DREA, UGEL                 | `{ comentario }`                                                              |

Los errores se devuelven como `{ error: string, campos?: Record<string,string> }`.

## 6. Pantallas

- **Login:** ingresar, ingresar con Google, "Activar cuenta", "¿Olvidaste tu contraseña?" y "Solicitar acceso".
- **Formulario de solicitud** con un mensaje de confirmación que muestra el código.
- **Panel → Solicitudes de acceso:** tabla con filtro por estado y un modal para aprobar o rechazar.

## 7. Fuera del alcance del MVP

- Avisar por correo al solicitante cuando su solicitud se aprueba o rechaza (se hará en el módulo 05 de notificaciones).
- Validar el DNI contra RENIEC.
- CAPTCHA (Turnstile). Se puede agregar sin cambiar la API.

---

## Ampliación 1.1 · Anular, reactivar, revertir, historial y exportar (2026-12-15)

**HU-01.6 Anular.** Como responsable, quiero anular una solicitud PENDIENTE que no corresponde (spam, duplicada o de prueba).

- El motivo es obligatorio y la solicitud pasa a ANULADA.
- Se anula en vez de borrar, para conservar la trazabilidad (requerimiento no funcional: "historial de cambios y operaciones"). Una anulación es reversible.

**HU-01.7 Reactivar.** Como responsable, quiero volver a PENDIENTE una solicitud RECHAZADA o ANULADA por error (por ejemplo, un error de verificación).

- El motivo es obligatorio.
- Si el mismo correo ya tiene otra solicitud PENDIENTE o un usuario activo, responde 409.

**HU-01.8 Revertir una aprobación.** Como responsable, quiero deshacer una aprobación equivocada.

- La solicitud vuelve a PENDIENTE y el usuario creado se **desactiva**: no se borra, para conservar su historial.
- Si después se vuelve a aprobar, se reactiva ese mismo usuario con el rol nuevo.
- Nadie puede revertir la aprobación de su propia cuenta.

**HU-01.9 Historial.** Cada solicitud muestra quién hizo qué y cuándo (registrar, aprobar, rechazar, anular, reactivar, revertir), con sus motivos. Los datos salen de `auditoria`.

**HU-01.10 Exportar.** La bandeja se puede exportar a Excel y PDF con el filtro de estado activo, hasta 5 000 filas. El alcance por rol es el mismo de la lista (un UGEL solo exporta lo suyo).

| Método | Ruta                                             | Descripción                                                                              |
| ------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| POST   | `/api/admin/solicitudes-acceso/:id/anular`       | `{ motivo }` · solo desde PENDIENTE                                                      |
| POST   | `/api/admin/solicitudes-acceso/:id/reabrir`      | `{ motivo }` · desde RECHAZADA, ANULADA o APROBADA (en ese caso, revierte la aprobación) |
| GET    | `/api/admin/solicitudes-acceso/:id/historial`    | Eventos de auditoría                                                                     |
| GET    | `/api/admin/solicitudes-acceso/exportar?estado=` | Filas para exportar (`estado=TODOS` permitido)                                           |

Modelo de datos: `migrations/0003_solicitud_acceso_anulada.sql` agrega el estado ANULADA. Como SQLite no permite cambiar un `CHECK`, la tabla se reconstruye.
