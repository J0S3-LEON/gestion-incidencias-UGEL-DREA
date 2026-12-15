/** Sentencia de auditoría lista para usar en un db.batch(). */
export function auditar(
  db: D1Database,
  a: {
    usuarioId: number | null;
    accion: string;
    entidad: string;
    entidadId: number | null;
    detalle?: unknown;
    ip?: string | null;
  },
) {
  return db
    .prepare(
      "INSERT INTO auditoria (usuario_id, accion, entidad, entidad_id, detalle, ip) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
    )
    .bind(
      a.usuarioId,
      a.accion,
      a.entidad,
      a.entidadId,
      a.detalle === undefined ? null : JSON.stringify(a.detalle),
      a.ip ?? null,
    );
}
