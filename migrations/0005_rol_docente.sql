-- Rol DOCENTE (ampliación de las specs 01 y 02). SQLite no permite alterar un CHECK:
-- se reconstruyen usuario y solicitud_acceso. defer_foreign_keys evita que fallen las
-- referencias a usuario mientras la tabla se reemplaza.
PRAGMA defer_foreign_keys = true;

CREATE TABLE usuario_nueva (
  id             INTEGER PRIMARY KEY,
  firebase_uid   TEXT UNIQUE,
  email          TEXT NOT NULL UNIQUE,
  nombres        TEXT NOT NULL,
  rol            TEXT NOT NULL CHECK (rol IN ('ADMIN','DREA','UGEL','ESPECIALISTA','DIRECTOR','DOCENTE')),
  ugel_id        INTEGER REFERENCES ugel(id),
  institucion_id INTEGER REFERENCES institucion(id),
  area_id        INTEGER REFERENCES area(id),
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO usuario_nueva SELECT * FROM usuario;
DROP TABLE usuario;
ALTER TABLE usuario_nueva RENAME TO usuario;
CREATE INDEX idx_usuario_rol ON usuario(rol);
CREATE INDEX idx_usuario_ugel ON usuario(ugel_id, rol);
CREATE INDEX idx_usuario_institucion ON usuario(institucion_id, activo);

CREATE TABLE solicitud_acceso_nueva (
  id                  INTEGER PRIMARY KEY,
  codigo              TEXT NOT NULL UNIQUE,
  nombres             TEXT NOT NULL,
  dni                 TEXT NOT NULL CHECK (length(dni) = 8),
  email               TEXT NOT NULL,
  celular             TEXT,
  cargo               TEXT NOT NULL CHECK (cargo IN ('DIRECTOR','DOCENTE','ESPECIALISTA','UGEL','DREA')),
  ugel_id             INTEGER NOT NULL REFERENCES ugel(id),
  codigo_modular      TEXT,
  nombre_institucion  TEXT,
  motivo              TEXT,
  estado              TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','ANULADA')),
  revisado_por        INTEGER REFERENCES usuario(id),
  comentario_revision TEXT,
  usuario_id          INTEGER REFERENCES usuario(id),
  ip                  TEXT,
  creado_en           TEXT NOT NULL DEFAULT (datetime('now')),
  revisado_en         TEXT
);
INSERT INTO solicitud_acceso_nueva SELECT * FROM solicitud_acceso;
DROP TABLE solicitud_acceso;
ALTER TABLE solicitud_acceso_nueva RENAME TO solicitud_acceso;
CREATE INDEX idx_acceso_estado ON solicitud_acceso(estado, creado_en);
CREATE INDEX idx_acceso_ugel ON solicitud_acceso(ugel_id, estado);
CREATE INDEX idx_acceso_email ON solicitud_acceso(email);
CREATE UNIQUE INDEX uq_acceso_pendiente ON solicitud_acceso(lower(email)) WHERE estado = 'PENDIENTE';
