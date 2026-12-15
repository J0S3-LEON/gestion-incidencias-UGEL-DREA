-- Spec 07: actividades de supervisión y compromisos.
ALTER TABLE actividad ADD COLUMN objetivo TEXT;
ALTER TABLE actividad ADD COLUMN participantes INTEGER;
ALTER TABLE actividad ADD COLUMN fecha_ejecucion TEXT;
ALTER TABLE actividad ADD COLUMN motivo_cancelacion TEXT;
ALTER TABLE actividad ADD COLUMN creado_por INTEGER REFERENCES usuario(id);
ALTER TABLE actividad ADD COLUMN solicitud_id INTEGER REFERENCES solicitud(id);
ALTER TABLE actividad ADD COLUMN actualizado_en TEXT;

CREATE INDEX idx_actividad_ugel_fecha ON actividad(ugel_id, fecha_programada);
CREATE INDEX idx_actividad_institucion_fecha ON actividad(institucion_id, fecha_programada);

CREATE TABLE compromiso (
  id           INTEGER PRIMARY KEY,
  actividad_id INTEGER NOT NULL REFERENCES actividad(id),
  descripcion  TEXT NOT NULL,
  responsable  TEXT,
  fecha_limite TEXT,
  cumplido     INTEGER NOT NULL DEFAULT 0 CHECK (cumplido IN (0, 1)),
  cumplido_en  TEXT,
  creado_en    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_compromiso_actividad ON compromiso(actividad_id);
