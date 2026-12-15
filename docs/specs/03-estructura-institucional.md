# 03 · Estructura institucional (DREA, UGEL, II.EE. y áreas)

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Cubrir el requerimiento "Registrar y mantener la estructura DREA > UGEL > institución educativa y las áreas responsables". Las solicitudes e incidencias (spec 05) se registran desde una institución, se filtran por UGEL y se derivan a un área. Por eso este catálogo tiene que estar completo y al día antes de construir esa spec.

La DREA es una sola (Ayacucho) y no tiene tabla propia: es el nivel regional, representado por los roles ADMIN y DREA.

## 2. Actores y alcance

| Actor | UGEL                 | Instituciones educativas                                    | Áreas                |
| ----- | -------------------- | ----------------------------------------------------------- | -------------------- |
| ADMIN | Crear y editar       | Todas: crear, editar, desactivar, reactivar, importar       | Crear, editar, desactivar |
| DREA  | Crear y editar       | Igual que ADMIN                                             | Igual que ADMIN      |
| UGEL  | —                    | Solo las de su UGEL. No puede moverlas a otra UGEL.         | —                    |
| Otros | —                    | Solo lectura de las activas, mediante `/api/catalogos`      | Solo lectura de las activas |

## 3. Historias de usuario y criterios de aceptación

**HU-03.1 UGEL.** Lista de las UGEL con el número de instituciones activas y de usuarios activos de cada una.

- Se crean y editan con código (único, en mayúsculas), nombre y provincia. Un código repetido responde 409.
- No se eliminan: las 11 UGEL de Ayacucho son fijas y tienen datos que dependen de ellas.
- Cualquier cambio invalida la caché KV de la lista pública de UGEL (`publico:ugel:v1`).

**HU-03.2 Listar instituciones.** Búsqueda por nombre o código modular, filtros por UGEL, nivel y estado (activa o inactiva), 20 por página. El usuario UGEL solo ve las de su UGEL aunque pida otra. Muestra cuántos usuarios activos tiene cada una.

**HU-03.3 Crear y editar una institución.**

- Datos: código modular (7 dígitos, único: un repetido responde 409), nombre (3 a 200 caracteres), nivel (INICIAL, PRIMARIA, SECUNDARIA, CETPRO u OTRO), distrito (3 a 80 caracteres) y UGEL.
- Si un dato no es válido, responde 400 con el detalle de cada campo.
- Mover una institución a otra UGEL solo se permite si no tiene usuarios ni solicitudes. Si los tiene, responde 409, porque esos registros guardan la UGEL de forma desnormalizada.
- Un usuario UGEL solo crea instituciones en su UGEL. Fuera de ella responde 403.

**HU-03.4 Desactivar y reactivar una institución.** El motivo es obligatorio.

- Una institución inactiva no aparece en `/api/catalogos/instituciones` y no se puede asignar a un director, ni al aprobar una solicitud (spec 01) ni al editar un usuario (spec 02).
- No se puede desactivar si tiene usuarios activos: responde 409 y pide reasignarlos primero.

**HU-03.5 Importar instituciones desde CSV.** Para cargar el padrón sin escribir una por una.

- El archivo tiene las columnas `codigo_modular, nombre, nivel, distrito, ugel` (`ugel` es el código de la UGEL, por ejemplo `UGEL-HUAMANGA`). Acepta coma o punto y coma como separador, como lo exporta Excel en español.
- El navegador lee el archivo y lo envía en lotes de hasta 500 filas.
- Si el código modular no existe, se crea la institución. Si existe, se actualizan su nombre, nivel y distrito. Una fila que intenta mover una institución existente a otra UGEL se rechaza.
- Para un usuario UGEL la columna `ugel` es opcional: se usa la suya, y las filas de otra UGEL se rechazan.
- Las filas inválidas no detienen el lote. La respuesta indica cuántas se crearon y actualizaron, y qué filas fallaron y por qué.

**HU-03.6 Áreas.** Lista de las áreas responsables de la DREA con su estado. Se crean y renombran (nombre único: uno repetido responde 409), y se desactivan o reactivan. Las áreas inactivas no aparecen en `/api/catalogos/areas`.

**HU-03.7 Exportar.** Excel y PDF de las instituciones con los filtros activos, hasta 5 000 filas, respetando el alcance.

Todos los cambios quedan en `auditoria` con su detalle (antes y después). Una importación deja un solo registro con sus totales.

## 4. Modelo de datos

Migración `0004_estructura_institucional.sql`:

- `institucion.activo` y `area.activo` (INTEGER, por defecto 1).
- Índice `idx_institucion_ugel_activo (ugel_id, activo, nombre)` para la lista filtrada y el catálogo.
- Índice `idx_usuario_institucion (institucion_id, activo)` para contar usuarios y validar la desactivación.

## 5. API

| Método | Ruta                                                           | Descripción                                    |
| ------ | -------------------------------------------------------------- | ---------------------------------------------- |
| GET    | `/api/admin/estructura/ugel`                                   | Lista con totales                              |
| POST   | `/api/admin/estructura/ugel`                                   | `{ codigo, nombre, provincia }`                |
| PATCH  | `/api/admin/estructura/ugel/:id`                               | `{ codigo, nombre, provincia }`                |
| GET    | `/api/admin/estructura/instituciones?q=&ugel_id=&nivel=&activo=&pagina=` | Lista                                |
| GET    | `/api/admin/estructura/instituciones/exportar?…`               | Filas para exportar                            |
| POST   | `/api/admin/estructura/instituciones`                          | `{ codigo_modular, nombre, nivel, distrito, ugel_id }` |
| PATCH  | `/api/admin/estructura/instituciones/:id`                      | Los mismos campos                              |
| POST   | `/api/admin/estructura/instituciones/:id/desactivar`           | `{ motivo }`                                   |
| POST   | `/api/admin/estructura/instituciones/:id/reactivar`            | `{ motivo }`                                   |
| POST   | `/api/admin/estructura/instituciones/importar`                 | `{ filas: [...] }` → `{ creadas, actualizadas, errores: [{ fila, error }] }` |
| GET    | `/api/admin/estructura/areas`                                  | Lista                                          |
| POST   | `/api/admin/estructura/areas`                                  | `{ nombre }`                                   |
| PATCH  | `/api/admin/estructura/areas/:id`                              | `{ nombre }`                                   |
| POST   | `/api/admin/estructura/areas/:id/desactivar` · `/reactivar`    | Sin cuerpo                                     |
| GET    | `/api/catalogos/instituciones?ugel_id=` · `/api/catalogos/areas` | Solo activas, para cualquier usuario registrado |

## 6. Pantallas

Panel → pestaña **Estructura**, con tres secciones: **Instituciones** (tabla con filtros, Nueva, Importar CSV, Editar, Desactivar/Reactivar y exportación), **UGEL** y **Áreas**. El usuario UGEL solo ve Instituciones.

En `seed/instituciones-ejemplo.csv` hay un archivo de ejemplo para probar la importación.

## 7. Fuera del alcance del MVP

- Sincronizar el padrón con ESCALE del MINEDU de forma automática.
- Áreas propias de cada UGEL: el MVP usa las áreas de la DREA para toda la región.
- Eliminar registros: solo se desactivan, para no romper el historial.
