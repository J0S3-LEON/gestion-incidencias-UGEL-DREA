# 04 · Catálogo de servicios

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Cubrir el requerimiento "Registrar el catálogo de servicios educativos con sus requisitos, plazos y área responsable". Cada solicitud o incidencia (spec 05) se registra sobre un servicio. El servicio decide:

- el **tipo** de pedido (solicitud, consulta, queja o incidencia),
- quién lo atiende primero (**UGEL** o **DREA**) y qué **área** es la responsable,
- el **plazo** de atención en días hábiles, con el que la spec 05 calcula la fecha límite (días hábiles, como en la Ley 27444 de Procedimiento Administrativo General),
- la **prioridad** con la que entra por defecto.

El catálogo también le da contexto al asistente virtual, para que responda con los requisitos y plazos reales.

## 2. Actores y permisos

| Actor                      | Puede                                                                     |
| -------------------------- | ------------------------------------------------------------------------- |
| Visitante (sin sesión)     | Consultar el catálogo de servicios activos.                               |
| Cualquier usuario activo   | Consultar el catálogo y preguntar al asistente sobre los servicios.       |
| ADMIN, DREA                | Crear, editar, desactivar y reactivar servicios, y exportar el catálogo.  |

El catálogo es regional: lo mantiene la DREA y aplica a todas las UGEL.

## 3. Historias de usuario y criterios de aceptación

**HU-04.1 Consultar el catálogo.** Como director, docente o ciudadano, quiero ver qué servicios ofrece la DREA, con sus requisitos y plazos.

- Muestra solo los servicios activos, con búsqueda por nombre o descripción y filtro por tipo.
- Cada servicio muestra nombre, tipo, descripción, requisitos, plazo en días hábiles, área responsable y quién lo atiende (UGEL o DREA).
- Es público y se guarda en caché: KV por 1 hora y navegador o CDN por 5 minutos. Cualquier cambio en el catálogo invalida la caché KV.

**HU-04.2 Registrar y editar un servicio.** Como funcionario de la DREA, quiero mantener el catálogo al día.

- Datos: nombre (5 a 120 caracteres, único sin distinguir mayúsculas: uno repetido responde 409), descripción (opcional, hasta 1 000 caracteres), requisitos (lista de 0 a 20, cada uno de hasta 200 caracteres), plazo (1 a 90 días hábiles), tipo (SOLICITUD, CONSULTA, QUEJA o INCIDENCIA), instancia que atiende (UGEL o DREA), prioridad por defecto (BAJA, MEDIA, ALTA o CRITICA) y área responsable (obligatoria y activa).
- Si un dato no es válido, responde 400 con el detalle de cada campo.
- Editar un servicio no cambia las solicitudes ya registradas: cada solicitud guarda su propia fecha límite.

**HU-04.3 Desactivar y reactivar.** El motivo es obligatorio. Un servicio inactivo desaparece del catálogo y no admite solicitudes nuevas, pero las que ya existen lo conservan.

**HU-04.4 Exportar.** Excel y PDF del catálogo con los filtros activos.

**HU-04.5 Asistente con el catálogo.** El asistente virtual recibe el catálogo vigente como contexto (nombre, tipo, plazo, área y requisitos) y lo usa para responder. Si un servicio no está en el catálogo, lo dice. El contexto se limita a 8 000 caracteres.

Todos los cambios quedan en `auditoria` con su detalle (antes y después).

## 4. Modelo de datos

La tabla `servicio` ya existe (migración 0001). La migración `0006_catalogo_servicios.sql` agrega:

- `tipo` (CHECK: SOLICITUD, CONSULTA, QUEJA, INCIDENCIA; por defecto SOLICITUD)
- `instancia` (CHECK: UGEL, DREA; por defecto UGEL)
- `prioridad` (CHECK: BAJA, MEDIA, ALTA, CRITICA; por defecto MEDIA)
- `actualizado_en`
- Índice único `uq_servicio_nombre (lower(nombre))` e índice `idx_servicio_activo (activo, tipo)`.

`requisitos` se guarda como texto, un requisito por línea, y la API lo devuelve como lista. `seed/servicios.sql` carga un catálogo inicial de ejemplo y no duplica los que ya existen.

## 5. API

| Método | Ruta                                                  | Descripción                                         |
| ------ | ----------------------------------------------------- | --------------------------------------------------- |
| GET    | `/api/publico/servicios`                              | Catálogo activo (con caché)                         |
| GET    | `/api/admin/servicios?q=&tipo=&area_id=&activo=`      | Lista completa para administrar y exportar          |
| POST   | `/api/admin/servicios`                                | `{ nombre, descripcion, requisitos[], plazo_dias, tipo, instancia, prioridad, area_id }` |
| PATCH  | `/api/admin/servicios/:id`                            | Los mismos campos                                   |
| POST   | `/api/admin/servicios/:id/desactivar` · `/reactivar`  | `{ motivo }`                                        |

## 6. Pantallas

Menú → **Servicios**, para todos los usuarios: tarjetas con búsqueda y filtro por tipo. Al abrir un servicio se ven sus requisitos. ADMIN y DREA tienen además la pestaña **Administrar**, con una tabla para crear, editar, desactivar y exportar.

## 7. Fuera del alcance del MVP

- Formularios distintos por servicio (campos propios de cada trámite).
- Costos y pagos de trámites.
- Servicios distintos por UGEL: el catálogo es uno solo para la región.
