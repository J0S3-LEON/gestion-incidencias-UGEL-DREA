-- Spec 01 ampliación 1.1: agrega el estado ANULADA. SQLite no permite alterar un CHECK: se reconstruye la tabla.
PRAGMA defer_foreign_keys = true;

CREATE TABLE solicitud_acceso_nueva (
  id                  INTEGER PRIMARY KEY,
  codigo              TEXT NOT NULL UNIQUE,
  nombres             TEXT NOT NULL,
  dni                 TEXT NOT NULL CHECK (length(dni) = 8),
  email               TEXT NOT NULL,
  celular             TEXT,
  cargo               TEXT NOT NULL CHECK (cargo IN ('DIRECTOR','ESPECIALISTA','UGEL','DREA')),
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

CREATE INDEX idx_usuario_ugel ON usuario(ugel_id, rol);
CREATE INDEX idx_auditoria_entidad ON auditoria(entidad, entidad_id);
