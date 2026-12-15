-- Spec 10: registro de uso del asistente IA (sin contenido de mensajes).
CREATE TABLE asistente_uso (
  id         INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  tipo       TEXT NOT NULL CHECK (tipo IN ('chat','sugerir','resumir')),
  creado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_asistente_uso ON asistente_uso(usuario_id, tipo, creado_en);
