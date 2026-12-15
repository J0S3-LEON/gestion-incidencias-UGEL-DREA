import type { Rol, Usuario } from "../env";

/** Flujo de estados de solicitudes e incidencias (spec 05, sección 3). Funciones puras: sin D1. */

export const ESTADOS = [
  "REGISTRADA",
  "DERIVADA",
  "EN_ATENCION",
  "OBSERVADA",
  "ATENDIDA",
  "CERRADA",
  "ANULADA",
] as const;
export type EstadoSolicitud = (typeof ESTADOS)[number];
export const FINALES: EstadoSolicitud[] = ["CERRADA", "ANULADA"];

export const ACCIONES = [
  "derivar",
  "escalar",
  "iniciar",
  "observar",
  "atender",
  "subsanar",
  "cerrar",
  "reabrir",
  "anular",
] as const;
export type Accion = (typeof ACCIONES)[number];

/** Lo que el flujo necesita saber de una solicitud. */
export interface SolicitudFlujo {
  estado: EstadoSolicitud;
  instancia: "UGEL" | "DREA";
  ugel_id: number;
  institucion_id: number;
  solicitante_id: number;
  responsable_id: number | null;
}

type Yo = Pick<Usuario, "id" | "rol" | "ugel_id" | "institucion_id">;

const regional = (rol: Rol) => rol === "ADMIN" || rol === "DREA";

export const esGestor = (yo: Yo, s: SolicitudFlujo) =>
  regional(yo.rol) ||
  (yo.rol === "UGEL" && s.instancia === "UGEL" && s.ugel_id === yo.ugel_id);

export const esResponsable = (yo: Yo, s: SolicitudFlujo) =>
  s.responsable_id === yo.id;

export const esSolicitante = (yo: Yo, s: SolicitudFlujo) =>
  s.solicitante_id === yo.id ||
  (yo.rol === "DIRECTOR" && s.institucion_id === yo.institucion_id);

export function puedeVer(yo: Yo, s: SolicitudFlujo): boolean {
  if (regional(yo.rol) || esResponsable(yo, s) || s.solicitante_id === yo.id)
    return true;
  if (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA")
    return s.ugel_id === yo.ugel_id;
  if (yo.rol === "DIRECTOR") return s.institucion_id === yo.institucion_id;
  return false;
}

interface Regla {
  quien: (yo: Yo, s: SolicitudFlujo) => boolean;
  desde: EstadoSolicitud[] | "NO_FINAL";
  hacia: EstadoSolicitud;
  condicion?: (s: SolicitudFlujo) => boolean;
}

export const REGLAS: Record<Accion, Regla> = {
  derivar: {
    quien: esGestor,
    desde: ["REGISTRADA", "DERIVADA", "EN_ATENCION", "OBSERVADA"],
    hacia: "DERIVADA",
  },
  escalar: {
    quien: (yo, s) =>
      esResponsable(yo, s) ||
      (yo.rol === "UGEL" && s.ugel_id === yo.ugel_id) ||
      regional(yo.rol),
    desde: "NO_FINAL",
    hacia: "REGISTRADA",
    condicion: (s) => s.instancia === "UGEL" && s.estado !== "ATENDIDA",
  },
  iniciar: { quien: esResponsable, desde: ["DERIVADA"], hacia: "EN_ATENCION" },
  observar: {
    quien: esResponsable,
    desde: ["EN_ATENCION"],
    hacia: "OBSERVADA",
  },
  atender: { quien: esResponsable, desde: ["EN_ATENCION"], hacia: "ATENDIDA" },
  subsanar: {
    quien: esSolicitante,
    desde: ["OBSERVADA"],
    hacia: "EN_ATENCION",
  },
  cerrar: { quien: esSolicitante, desde: ["ATENDIDA"], hacia: "CERRADA" },
  reabrir: { quien: esSolicitante, desde: ["ATENDIDA"], hacia: "EN_ATENCION" },
  anular: {
    quien: (yo, s) => esSolicitante(yo, s) || esGestor(yo, s),
    desde: ["REGISTRADA", "DERIVADA"],
    hacia: "ANULADA",
  },
};

const estadoAdmite = (r: Regla, s: SolicitudFlujo) =>
  (r.desde === "NO_FINAL"
    ? !FINALES.includes(s.estado)
    : r.desde.includes(s.estado)) &&
  (r.condicion?.(s) ?? true);

/** Resultado de intentar una acción: permitida, sin papel (403) o estado que no la admite (409). */
export function evaluar(
  yo: Yo,
  s: SolicitudFlujo,
  accion: Accion,
): "ok" | "sin_permiso" | "estado" {
  const r = REGLAS[accion];
  if (!r.quien(yo, s)) return "sin_permiso";
  return estadoAdmite(r, s) ? "ok" : "estado";
}

/** Acciones que el usuario puede hacer ahora sobre la solicitud. */
export const accionesPermitidas = (yo: Yo, s: SolicitudFlujo): Accion[] =>
  ACCIONES.filter((a) => evaluar(yo, s, a) === "ok");

/** Roles que pueden ser responsables según la instancia. */
export const rolesResponsables = (instancia: "UGEL" | "DREA"): Rol[] =>
  instancia === "UGEL" ? ["ESPECIALISTA", "UGEL"] : ["DREA", "ADMIN"];

/**
 * Condición SQL de visibilidad (alias `s` para solicitud), con sus parámetros.
 * Debe coincidir con `puedeVer`.
 */
export function filtroVisibilidad(yo: Yo): { sql: string; params: unknown[] } {
  if (regional(yo.rol)) return { sql: "1 = 1", params: [] };
  if (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA")
    return {
      sql: "(s.ugel_id = ? OR s.responsable_id = ? OR s.solicitante_id = ?)",
      params: [yo.ugel_id, yo.id, yo.id],
    };
  if (yo.rol === "DIRECTOR")
    return {
      sql: "(s.institucion_id = ? OR s.solicitante_id = ? OR s.responsable_id = ?)",
      params: [yo.institucion_id, yo.id, yo.id],
    };
  return {
    sql: "(s.solicitante_id = ? OR s.responsable_id = ?)",
    params: [yo.id, yo.id],
  };
}
