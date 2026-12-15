# 08 · Evidencias (R2)

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Adjuntar archivos de respaldo a solicitudes (documentos del pedido, informes de atención) y a actividades (actas, fotos, listas de asistencia). Los archivos viven en Cloudflare R2 (bucket `drea-evidencias`) y sus metadatos en D1 (tabla `evidencia`).

## 2. Actores y permisos

| Sobre…    | Ven                                       | Suben                                                                  | Eliminan                                                |
| --------- | ----------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------- |
| Solicitud | Quienes pueden ver la solicitud (spec 05) | Solicitante, responsable y gestor, mientras no esté CERRADA ni ANULADA | Quien lo subió, o un gestor, con las mismas condiciones |
| Actividad | Quienes pueden ver la actividad (spec 07) | Quienes la gestionan, mientras no esté CANCELADA                       | Quien lo subió, o quien gestiona la actividad           |

## 3. Historias de usuario y criterios de aceptación

**HU-08.1 Subir.** Como responsable, quiero adjuntar una evidencia a una solicitud o actividad.

- Formatos: PDF, JPG, PNG, WEBP, DOCX y XLSX. Máximo 10 MB por archivo y 20 archivos por solicitud o actividad.
- El tipo se valida por extensión **y** por la firma del contenido (los primeros bytes): un `.pdf` que no empieza con `%PDF` se rechaza con 415.
- Descripción opcional, de hasta 300 caracteres.
- Clave en R2: `solicitudes/{id}/{uuid}.{ext}` o `actividades/{id}/{uuid}.{ext}`. El nombre original se guarda solo en D1.
- Primero se escribe en R2 y luego en D1. Si D1 falla, se borra el objeto de R2 para no dejar archivos huérfanos.
- En una solicitud, el adjunto queda en el historial como "adjuntó" y avisa a la otra parte.

**HU-08.2 Listar.** El detalle de la solicitud o actividad lista sus evidencias con nombre, tamaño, quién la subió, cuándo y descripción.

**HU-08.3 Ver y descargar.** El archivo se descarga a través del Worker, tras comprobar los permisos; nunca hay URL pública del bucket. Los PDF e imágenes se muestran en línea; los DOCX y XLSX se descargan. Cabeceras: `Content-Type` guardado, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` y `Cache-Control: private`.

**HU-08.4 Eliminar.** Quien la subió, o quien gestiona, puede eliminarla mientras se cumplan las condiciones de la tabla. Se borra de R2 y de D1, y queda en `auditoria`.

## 4. Modelo de datos

La tabla `evidencia` existe desde la migración 0001. La migración `0010_evidencias.sql` agrega `descripcion` e índices por `solicitud_id` y por `actividad_id`. La API garantiza que cada evidencia pertenezca a exactamente una solicitud o una actividad.

## 5. API

| Método | Ruta                                               | Descripción                                                                       |
| ------ | -------------------------------------------------- | --------------------------------------------------------------------------------- |
| GET    | `/api/evidencias?solicitud_id=` o `?actividad_id=` | Lista                                                                             |
| POST   | `/api/evidencias`                                  | `multipart/form-data`: `archivo`, `solicitud_id` o `actividad_id`, `descripcion?` |
| GET    | `/api/evidencias/:id/archivo`                      | Contenido del archivo                                                             |
| DELETE | `/api/evidencias/:id`                              | Eliminar                                                                          |

## 6. Pantallas

Sección **Evidencias** en el panel de detalle de solicitudes y actividades: zona para arrastrar y soltar o elegir archivos (varios a la vez, con progreso), una lista con ícono por tipo, y los botones _Ver_ y _Eliminar_. Las imágenes muestran una miniatura.

## 7. Fuera del alcance del MVP

- Antivirus de los archivos subidos.
- Versionado de archivos y papelera.
- Subida directa a R2 con URL prefirmada: los 10 MB caben en el límite de petición del Worker.
- Compresión de imágenes en el navegador.
