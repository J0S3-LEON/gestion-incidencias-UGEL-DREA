import type { Usuario } from "../env";
import type { SolicitudFlujo } from "./flujo";
import { esDiaHabil, sumarDiasHabiles } from "./fechas";

/** Avisos dentro del sistema (spec 06). */

export type SolicitudAviso = SolicitudFlujo & {
  id: number;
  codigo: string;
  asunto: string;
};

interface Regla {
  /** Condición SQL sobre `u` (usuario destinatario) y sus parámetros. */
  destinatarios: (s: SolicitudAviso) => [string, unknown[]];
  /** Mensaje para el responsable y para los demás. */
  mensaje: (
    s: SolicitudAviso,
    yo: Usuario,
  ) => { responsable?: string; otros: string };
}

const solicitante = (s: SolicitudAviso): [string, unknown[]] => [
  "u.id = ?",
  [s.solicitante_id],
];
const solicitanteYDirectores = (s: SolicitudAviso): [string, unknown[]] => [
  "(u.id = ? OR (u.rol = 'DIRECTOR' AND u.institucion_id = ?))",
  [s.solicitante_id, s.institucion_id],
];
const responsable = (s: SolicitudAviso): [string, unknown[]] => [
  "u.id = ?",
  [s.responsable_id ?? 0],
];
const ambos = (s: SolicitudAviso): [string, unknown[]] => [
  "(u.id = ? OR u.id = ?)",
  [s.solicitante_id, s.responsable_id ?? 0],
];

const ref = (s: SolicitudAviso) => `${s.codigo} «${s.asunto}»`;

/** Quién recibe aviso de cada evento (spec 06, HU-06.1). */
export const REGLAS_AVISO: Record<string, Regla> = {
  crear: {
    destinatarios: (s) =>
      s.instancia === "UGEL"
        ? ["(u.rol = 'UGEL' AND u.ugel_id = ?)", [s.ugel_id]]
        : ["u.rol = 'DREA'", []],
    mensaje: (s) => ({ otros: `Nueva solicitud por derivar: ${ref(s)}` }),
  },
  derivar: {
    destinatarios: ambos,
    mensaje: (s, yo) => ({
      responsable: `${yo.nombres} te asignó la solicitud ${ref(s)}`,
      otros: `Tu solicitud ${ref(s)} fue derivada a un responsable`,
    }),
  },
  escalar: {
    destinatarios: (s) => ["(u.rol = 'DREA' OR u.id = ?)", [s.solicitante_id]],
    mensaje: (s) => ({
      otros: `La solicitud ${ref(s)} fue escalada a la DREA`,
    }),
  },
  iniciar: {
    destinatarios: solicitante,
    mensaje: (s) => ({ otros: `Tu solicitud ${ref(s)} está en atención` }),
  },
  observar: {
    destinatarios: solicitanteYDirectores,
    mensaje: (s) => ({
      otros: `La solicitud ${ref(s)} tiene una observación: revísala y subsánala`,
    }),
  },
  atender: {
    destinatarios: solicitanteYDirectores,
    mensaje: (s) => ({
      otros: `La solicitud ${ref(s)} fue atendida: confirma tu conformidad`,
    }),
  },
  subsanar: {
    destinatarios: responsable,
    mensaje: (s) => ({ otros: `Se subsanó la observación de ${ref(s)}` }),
  },
  reabrir: {
    destinatarios: responsable,
    mensaje: (s) => ({
      otros: `El solicitante no está conforme con la atención de ${ref(s)}`,
    }),
  },
  cerrar: {
    destinatarios: responsable,
    mensaje: (s) => ({
      otros: `El solicitante cerró ${ref(s)} y calificó la atención`,
    }),
  },
  anular: {
    destinatarios: ambos,
    mensaje: (s) => ({ otros: `La solicitud ${ref(s)} fue anulada` }),
  },
  comentar: {
    destinatarios: ambos,
    mensaje: (s, yo) => ({ otros: `${yo.nombres} comentó en ${ref(s)}` }),
  },
  adjuntar: {
    destinatarios: ambos,
    mensaje: (s, yo) => ({
      otros: `${yo.nombres} adjuntó una evidencia en ${ref(s)}`,
    }),
  },
};

/**
 * Sentencia que inserta los avisos de un evento. Va en el mismo lote, justo después del historial:
 * `changes() > 0` hace que no se inserte nada si el cambio de estado no ocurrió.
 * Nadie recibe aviso de lo que hizo él mismo.
 */
export async function notificacionesDe(
  db: D1Database,
  evento: string,
  s: SolicitudAviso,
  yo: Usuario,
): Promise<D1PreparedStatement[]> {
  const regla = REGLAS_AVISO[evento];
  if (!regla) return [];
  const [cond, params] = regla.destinatarios(s);
  const m = regla.mensaje(s, yo);
  return [
    db
      .prepare(
        `INSERT INTO notificacion (usuario_id, mensaje, enlace, solicitud_id, tipo)
         SELECT u.id, CASE WHEN u.id = ? THEN ? ELSE ? END, ?, ?, ?
         FROM usuario u
         WHERE u.activo = 1 AND u.id != ? AND ${cond} AND changes() > 0`,
      )
      .bind(
        s.responsable_id ?? 0,
        m.responsable ?? m.otros,
        m.otros,
        `#solicitudes/${s.id}`,
        s.id,
        evento,
        yo.id,
        ...params,
      ),
  ];
}

/**
 * Recordatorios de plazo (HU-06.5). Idempotente: no repite un recordatorio ya enviado
 * a ese responsable para esa solicitud. Devuelve cuántos avisos insertó.
 */
export async function enviarRecordatorios(db: D1Database, hoy: string) {
  if (!esDiaHabil(hoy)) return 0;
  const manana = sumarDiasHabiles(hoy, 1);
  const pendientes =
    "s.estado IN ('DERIVADA','EN_ATENCION') AND s.responsable_id IS NOT NULL";
  const [porVencer, vencidas] = await db.batch([
    db
      .prepare(
        `INSERT INTO notificacion (usuario_id, mensaje, enlace, solicitud_id, tipo)
         SELECT s.responsable_id,
                'La solicitud ' || s.codigo || ' «' || s.asunto || '» vence ' ||
                  CASE WHEN s.fecha_limite = ?1 THEN 'hoy' ELSE 'mañana' END,
                '#solicitudes/' || s.id, s.id, 'recordatorio'
         FROM solicitud s JOIN usuario u ON u.id = s.responsable_id AND u.activo = 1
         WHERE ${pendientes} AND s.fecha_limite IN (?1, ?2)
           AND NOT EXISTS (SELECT 1 FROM notificacion n WHERE n.solicitud_id = s.id
                           AND n.tipo = 'recordatorio' AND n.usuario_id = s.responsable_id)`,
      )
      .bind(hoy, manana),
    db
      .prepare(
        `INSERT INTO notificacion (usuario_id, mensaje, enlace, solicitud_id, tipo)
         SELECT s.responsable_id,
                'La solicitud ' || s.codigo || ' «' || s.asunto || '» venció el ' ||
                  substr(s.fecha_limite, 9, 2) || '/' || substr(s.fecha_limite, 6, 2),
                '#solicitudes/' || s.id, s.id, 'vencida'
         FROM solicitud s JOIN usuario u ON u.id = s.responsable_id AND u.activo = 1
         WHERE ${pendientes} AND s.fecha_limite < ?1
           AND NOT EXISTS (SELECT 1 FROM notificacion n WHERE n.solicitud_id = s.id
                           AND n.tipo = 'vencida' AND n.usuario_id = s.responsable_id)`,
      )
      .bind(hoy),
  ]);
  return (porVencer.meta.changes ?? 0) + (vencidas.meta.changes ?? 0);
}

/** Aviso genérico a usuarios activos que cumplen `condicion` (alias `u`), excepto quien actúa. */
export function avisar(
  db: D1Database,
  a: {
    condicion: string;
    params: unknown[];
    mensaje: string;
    enlace: string;
    tipo: string;
    actorId: number;
  },
) {
  return db
    .prepare(
      `INSERT INTO notificacion (usuario_id, mensaje, enlace, tipo)
       SELECT u.id, ?, ?, ? FROM usuario u
       WHERE u.activo = 1 AND u.id != ? AND ${a.condicion}`,
    )
    .bind(a.mensaje, a.enlace, a.tipo, a.actorId, ...a.params);
}
