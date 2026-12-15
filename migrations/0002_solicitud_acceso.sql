-- Spec 01: solicitudes de acceso al sistema (registro controlado).
CREATE TABLE solicitud_acceso (
  id                  INTEGER PRIMARY KEY,
  codigo              TEXT NOT NULL UNIQUE,          -- ACC-2026-000001
  nombres             TEXT NOT NULL,
  dni                 TEXT NOT NULL CHECK (length(dni) = 8),
  email               TEXT NOT NULL,
  celular             TEXT,
  cargo               TEXT NOT NULL CHECK (cargo IN ('DIRECTOR','ESPECIALISTA','UGEL','DREA')),
  ugel_id             INTEGER NOT NULL REFERENCES ugel(id),
  codigo_modular      TEXT,
  nombre_institucion  TEXT,
  motivo              TEXT,
  estado              TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA')),
  revisado_por        INTEGER REFERENCES usuario(id),
  comentario_revision TEXT,
  usuario_id          INTEGER REFERENCES usuario(id),
  ip                  TEXT,
  creado_en           TEXT NOT NULL DEFAULT (datetime('now')),
  revisado_en         TEXT
);
CREATE INDEX idx_acceso_estado ON solicitud_acceso(estado, creado_en);
CREATE INDEX idx_acceso_ugel ON solicitud_acceso(ugel_id, estado);
CREATE INDEX idx_acceso_email ON solicitud_acceso(email);
CREATE UNIQUE INDEX uq_acceso_pendiente ON solicitud_acceso(lower(email)) WHERE estado = 'PENDIENTE';
