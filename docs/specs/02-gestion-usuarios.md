# 02 · Gestión de usuarios y roles

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Cubrir el requerimiento "Registrar, actualizar y desactivar usuarios. Asignar perfiles y permisos según la función desempeñada". El alta de usuarios entra por la spec 01 (solicitud de acceso). Este módulo administra a los usuarios que ya existen.

## 2. Actores y alcance

| Actor | Ve                  | Puede modificar                                                        |
| ----- | ------------------- | ---------------------------------------------------------------------- |
| ADMIN | Todos               | Todos, salvo a sí mismo. Asigna cualquier rol.                         |
| DREA  | Todos               | Usuarios que no son ADMIN. Asigna DREA, UGEL, ESPECIALISTA o DIRECTOR. |
| UGEL  | Usuarios de su UGEL | Solo DIRECTOR o ESPECIALISTA de su UGEL, y solo con esos roles.        |

## 3. Historias de usuario y criterios de aceptación

**HU-02.1 Listar.** Búsqueda por nombre o correo, filtros por rol, UGEL y estado (activo o inactivo), 20 por página.

**HU-02.2 Cambiar rol o ubicación.** Se cambia el rol, la UGEL y la institución.

- DIRECTOR exige una institución de esa UGEL. ADMIN y DREA no llevan UGEL. UGEL, ESPECIALISTA y DIRECTOR sí la llevan.
- Nadie puede cambiar su propio rol: responde 403.
- Fuera del alcance del revisor responde 403.

**HU-02.3 Desactivar.** El motivo es obligatorio.

- El usuario pierde el acceso en su siguiente petición, porque `requireAuth` solo acepta usuarios activos.
- No se puede desactivar uno mismo ni al último ADMIN activo: responde 409.

**HU-02.4 Reactivar.** Vuelve a activar la cuenta. El motivo es obligatorio.

**HU-02.5 Exportar.** Excel y PDF con los filtros activos, hasta 5 000 filas, respetando el alcance.

Todos los cambios quedan en `auditoria` con su detalle (antes y después).

## 4. API

| Método | Ruta                                                   | Descripción                          |
| ------ | ------------------------------------------------------ | ------------------------------------ |
| GET    | `/api/admin/usuarios?q=&rol=&ugel_id=&activo=&pagina=` | Lista                                |
| GET    | `/api/admin/usuarios/exportar?…`                       | Filas para exportar                  |
| PATCH  | `/api/admin/usuarios/:id`                              | `{ rol, ugel_id?, institucion_id? }` |
| POST   | `/api/admin/usuarios/:id/desactivar`                   | `{ motivo }`                         |
| POST   | `/api/admin/usuarios/:id/reactivar`                    | `{ motivo }`                         |

## 5. Pantallas

Panel → pestaña **Usuarios**: tabla con filtros, botones Editar y Desactivar/Reactivar, y exportación a Excel o PDF.

## 6. Fuera del alcance del MVP

- Crear usuarios sin pasar por una solicitud (el ADMIN puede enviarse una solicitud y aprobarla).
- Permisos finos por acción: el MVP usa roles fijos.
