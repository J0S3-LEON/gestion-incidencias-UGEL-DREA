-- Esquema inicial: DREA > UGEL > Institución educativa, usuarios, servicios,
-- solicitudes/incidencias con historial, actividades de supervisión, evidencias y auditoría.

CREATE TABLE ugel (
  id          INTEGER PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  provincia   TEXT NOT NULL
);

CREATE TABLE institucion (
  id            INTEGER PRIMARY KEY,
  codigo_modular TEXT NOT NULL UNIQUE,
  nombre        TEXT NOT NULL,
  nivel         TEXT NOT NULL CHECK (nivel IN ('INICIAL','PRIMARIA','SECUNDARIA','CETPRO','OTRO')),
  distrito      TEXT NOT NULL,
  ugel_id       INTEGER NOT NULL REFERENCES ugel(id)
);
CREATE INDEX idx_institucion_ugel ON institucion(ugel_id);

CREATE TABLE area (
  id      INTEGER PRIMARY KEY,
  nombre  TEXT NOT NULL UNIQUE
);

CREATE TABLE usuario (
  id             INTEGER PRIMARY KEY,
  firebase_uid   TEXT UNIQUE,
  email          TEXT NOT NULL UNIQUE,
  nombres        TEXT NOT NULL,
  rol            TEXT NOT NULL CHECK (rol IN ('ADMIN','DREA','UGEL','ESPECIALISTA','DIRECTOR')),
  ugel_id        INTEGER REFERENCES ugel(id),
  institucion_id INTEGER REFERENCES institucion(id),
  area_id        INTEGER REFERENCES area(id),
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_usuario_rol ON usuario(rol);

CREATE TABLE servicio (
  id           INTEGER PRIMARY KEY,
  nombre       TEXT NOT NULL,
  descripcion  TEXT,
  requisitos   TEXT,
  plazo_dias   INTEGER NOT NULL DEFAULT 15,
  area_id      INTEGER REFERENCES area(id),
  activo       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE solicitud (
  id              INTEGER PRIMARY KEY,
  codigo          TEXT NOT NULL UNIQUE,            -- p.ej. SOL-2026-000123
  tipo            TEXT NOT NULL CHECK (tipo IN ('SOLICITUD','CONSULTA','QUEJA','INCIDENCIA')),
  asunto          TEXT NOT NULL,
  descripcion     TEXT NOT NULL,
  prioridad       TEXT NOT NULL DEFAULT 'MEDIA' CHECK (prioridad IN ('BAJA','MEDIA','ALTA','CRITICA')),
  estado          TEXT NOT NULL DEFAULT 'REGISTRADA'
                  CHECK (estado IN ('REGISTRADA','DERIVADA','EN_ATENCION','OBSERVADA','ATENDIDA','CERRADA','ANULADA')),
  servicio_id     INTEGER REFERENCES servicio(id),
  institucion_id  INTEGER NOT NULL REFERENCES institucion(id),
  ugel_id         INTEGER NOT NULL REFERENCES ugel(id),   -- desnormalizado para filtrar rápido
  area_id         INTEGER REFERENCES area(id),
  solicitante_id  INTEGER NOT NULL REFERENCES usuario(id),
  responsable_id  INTEGER REFERENCES usuario(id),
  fecha_limite    TEXT,
  creado_en       TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now')),
  cerrado_en      TEXT,
  satisfaccion    INTEGER CHECK (satisfaccion BETWEEN 1 AND 5)
);
CREATE INDEX idx_solicitud_ugel_estado ON solicitud(ugel_id, estado);
CREATE INDEX idx_solicitud_institucion ON solicitud(institucion_id);
CREATE INDEX idx_solicitud_responsable ON solicitud(responsable_id, estado);
CREATE INDEX idx_solicitud_creado ON solicitud(creado_en);

CREATE TABLE solicitud_historial (
  id            INTEGER PRIMARY KEY,
  solicitud_id  INTEGER NOT NULL REFERENCES solicitud(id),
  usuario_id    INTEGER NOT NULL REFERENCES usuario(id),
  estado_antes  TEXT,
  estado_nuevo  TEXT NOT NULL,
  comentario    TEXT,
  creado_en     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_historial_solicitud ON solicitud_historial(solicitud_id);

CREATE TABLE actividad (
  id              INTEGER PRIMARY KEY,
  tipo            TEXT NOT NULL CHECK (tipo IN ('VISITA','CAPACITACION','REUNION','ASISTENCIA_TECNICA')),
  titulo          TEXT NOT NULL,
  institucion_id  INTEGER REFERENCES institucion(id),
  ugel_id         INTEGER REFERENCES ugel(id),
  responsable_id  INTEGER NOT NULL REFERENCES usuario(id),
  fecha_programada TEXT NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'PROGRAMADA' CHECK (estado IN ('PROGRAMADA','EJECUTADA','CANCELADA')),
  resultados      TEXT,
  compromisos     TEXT,
  compromisos_cumplidos INTEGER,
  creado_en       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_actividad_responsable ON actividad(responsable_id, fecha_programada);

CREATE TABLE evidencia (
  id            INTEGER PRIMARY KEY,
  r2_key        TEXT NOT NULL UNIQUE,
  nombre        TEXT NOT NULL,
  mime          TEXT NOT NULL,
  bytes         INTEGER NOT NULL,
  solicitud_id  INTEGER REFERENCES solicitud(id),
  actividad_id  INTEGER REFERENCES actividad(id),
  subido_por    INTEGER NOT NULL REFERENCES usuario(id),
  creado_en     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE notificacion (
  id          INTEGER PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuario(id),
  mensaje     TEXT NOT NULL,
  enlace      TEXT,
  leida       INTEGER NOT NULL DEFAULT 0,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_notificacion_usuario ON notificacion(usuario_id, leida);

CREATE TABLE auditoria (
  id          INTEGER PRIMARY KEY,
  usuario_id  INTEGER REFERENCES usuario(id),
  accion      TEXT NOT NULL,
  entidad     TEXT NOT NULL,
  entidad_id  INTEGER,
  detalle     TEXT,
  ip          TEXT,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_auditoria_creado ON auditoria(creado_en);
