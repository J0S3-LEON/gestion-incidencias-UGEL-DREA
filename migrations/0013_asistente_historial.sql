-- Spec 10, HU-10.6: historial del chat por usuario.
CREATE TABLE asistente_mensaje (
  id         INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  rol        TEXT NOT NULL CHECK (rol IN ('user','assistant')),
  contenido  TEXT NOT NULL,
  creado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_asistente_mensaje ON asistente_mensaje(usuario_id, id);
