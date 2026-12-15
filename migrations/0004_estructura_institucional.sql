-- Spec 03: estructura institucional. Instituciones y áreas se desactivan en lugar de eliminarse.
ALTER TABLE institucion ADD COLUMN activo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE area ADD COLUMN activo INTEGER NOT NULL DEFAULT 1;

CREATE INDEX idx_institucion_ugel_activo ON institucion(ugel_id, activo, nombre);
CREATE INDEX idx_usuario_institucion ON usuario(institucion_id, activo);
