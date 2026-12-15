# 09 · Reportes y exportación

Estado: **Aprobada para implementar** · Fecha: 2026-12-15

## 1. Objetivo

Dar a la DREA, a las UGEL y a los directores indicadores de gestión para tomar decisiones: cuántas solicitudes llegan y de qué tipo, cuántas se atienden dentro del plazo, cuánto se tarda en atenderlas, cómo califican los usuarios la atención, y cuánto del trabajo de campo programado se ejecuta y con qué cumplimiento de compromisos. Todo se puede exportar a Excel y PDF.

## 2. Actores y alcance

| Actor              | Alcance de los reportes                         |
| ------------------ | ----------------------------------------------- |
| DREA, ADMIN        | Toda la región, o una UGEL elegida en el filtro |
| UGEL, ESPECIALISTA | Su UGEL                                         |
| DIRECTOR           | Su institución                                  |
| DOCENTE            | Sin acceso (403)                                |

## 3. Historias de usuario y criterios de aceptación

**HU-09.1 Indicadores de solicitudes.** Para el rango de fechas, según la fecha de registro:

- Total registradas, atendidas y anuladas, y vencidas abiertas a la fecha.
- **% atendidas dentro del plazo**: fecha de atención (hora de Lima) menor o igual a la fecha límite, sobre el total de atendidas.
- **Tiempo promedio de atención**, en días calendario entre el registro y la atención.
- **Satisfacción promedio** (1 a 5) y número de calificaciones.
- Distribución por estado, por tipo, por UGEL (con atendidas, % en plazo y vencidas) y los 10 servicios más solicitados.
- Tendencia mensual: registradas frente a atendidas por mes.

**HU-09.2 Indicadores de actividades.** Para el rango, según la fecha programada:

- Programadas, ejecutadas, canceladas y pendientes de registro.
- **% de ejecución**: ejecutadas sobre el total no cancelado.
- Participantes totales.
- **% de compromisos cumplidos.**
- Desglose por tipo y por UGEL.

**HU-09.3 Filtros.** Rango de fechas (por defecto, los últimos 12 meses hasta hoy; máximo 3 años) y, para DREA y ADMIN, la UGEL. Un rango no válido responde 400.

**HU-09.4 Caché.** Cada combinación de alcance y filtros se guarda en KV durante 5 minutos (`reporte:v1:…`). La respuesta indica `X-Cache: HIT` o `MISS` y la hora en que se generó, y la pantalla muestra "Datos de hace N minutos".

**HU-09.5 Exportar.**

- **Excel:** un libro con una hoja por sección: resumen, por UGEL, por tipo, por servicio, tendencia, actividades y detalle por institución.
- **PDF:** las mismas tablas en un documento con encabezado institucional.
- El detalle por institución sale de `/api/reportes/instituciones`, con el mismo alcance y filtros, hasta 5 000 filas.

## 4. Modelo de datos

No hay tablas nuevas: todo se calcula con agregaciones sobre `solicitud`, `actividad` y `compromiso`, usando los índices de las specs 05 y 07. La migración `0011_indices_reportes.sql` agrega `solicitud(creado_en, ugel_id)` y `actividad(fecha_programada, ugel_id)` para los rangos regionales.

## 5. API

| Método | Ruta                                                 | Descripción                           |
| ------ | ---------------------------------------------------- | ------------------------------------- |
| GET    | `/api/reportes?desde=&hasta=&ugel_id=`               | Indicadores (con caché KV)            |
| GET    | `/api/reportes/instituciones?desde=&hasta=&ugel_id=` | Detalle por institución para exportar |

## 6. Pantallas

Menú → **Reportes** (todos los roles excepto docente):

- Filtros en una fila: desde, hasta, UGEL y atajos de 30 días, 6 meses y 12 meses.
- Tarjetas de cifras clave.
- Barras de la tendencia mensual.
- Barras horizontales por UGEL, tipo, estado y servicio, con el valor rotulado.
- Sección de actividades.
- Botones de exportación a Excel y PDF.

## 7. Fuera del alcance del MVP

- Reportes programados por correo.
- Tableros personalizables.
- Comparación entre períodos.
- Mapas.
