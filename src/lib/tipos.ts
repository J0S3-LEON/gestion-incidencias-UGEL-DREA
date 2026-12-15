export type Rol =
  "ADMIN" | "DREA" | "UGEL" | "ESPECIALISTA" | "DIRECTOR" | "DOCENTE";
export const ROLES: Rol[] = [
  "ADMIN",
  "DREA",
  "UGEL",
  "ESPECIALISTA",
  "DIRECTOR",
  "DOCENTE",
];
/** Directores y docentes pertenecen a una institución (igual que worker/lib/permisos.ts). */
export const rolConInstitucion = (rol: Rol) =>
  rol === "DIRECTOR" || rol === "DOCENTE";
export interface Usuario {
  id: number;
  nombres: string;
  rol: Rol;
  ugel_id: number | null;
  institucion_id: number | null;
  email?: string;
  ugel?: string | null;
  institucion?: string | null;
}
export interface Me {
  uid: string;
  email: string;
  usuario: Usuario | null;
}
export interface Ugel {
  id: number;
  nombre: string;
  provincia: string;
}
export interface Institucion {
  id: number;
  codigo_modular: string;
  nombre: string;
  nivel: string;
  distrito: string;
  ugel_id: number;
}
export interface SolicitudAcceso {
  id: number;
  codigo: string;
  nombres: string;
  dni: string;
  email: string;
  celular: string | null;
  cargo: Rol;
  ugel_id: number;
  ugel: string;
  codigo_modular: string | null;
  nombre_institucion: string | null;
  motivo: string | null;
  estado: EstadoAcceso;
  comentario_revision: string | null;
  revisado_por: string | null;
  creado_en: string;
  revisado_en: string | null;
}
export const ROL_LABEL: Record<Rol, string> = {
  ADMIN: "Administrador",
  DREA: "Funcionario DREA",
  UGEL: "Funcionario UGEL",
  ESPECIALISTA: "Especialista",
  DIRECTOR: "Director(a)",
  DOCENTE: "Docente",
};
export type EstadoAcceso = "PENDIENTE" | "APROBADA" | "RECHAZADA" | "ANULADA";
export interface UsuarioAdmin {
  id: number;
  email: string;
  nombres: string;
  rol: Rol;
  ugel_id: number | null;
  ugel: string | null;
  institucion_id: number | null;
  institucion: string | null;
  codigo_modular: string | null;
  activo: number;
  vinculado: number;
  creado_en: string;
  gestionable?: boolean;
}
export interface EventoHistorial {
  accion: string;
  detalle: { motivo?: string; rol?: string } | null;
  creado_en: string;
  usuario: string | null;
}
/** Roles que cada revisor puede asignar (mismo criterio que worker/lib/permisos.ts). */
export function rolesAsignables(rol: Rol): Rol[] {
  if (rol === "ADMIN")
    return ["DOCENTE", "DIRECTOR", "ESPECIALISTA", "UGEL", "DREA", "ADMIN"];
  if (rol === "DREA")
    return ["DOCENTE", "DIRECTOR", "ESPECIALISTA", "UGEL", "DREA"];
  if (rol === "UGEL") return ["DOCENTE", "DIRECTOR", "ESPECIALISTA"];
  return [];
}
export const NIVELES = ["INICIAL", "PRIMARIA", "SECUNDARIA", "CETPRO", "OTRO"];
export interface UgelAdmin extends Ugel {
  codigo: string;
  instituciones: number;
  usuarios: number;
}
export interface InstitucionAdmin extends Institucion {
  ugel: string;
  ugel_codigo: string;
  activo: number;
  usuarios: number;
}
export interface Area {
  id: number;
  nombre: string;
  activo: number;
}
export type TipoServicio = "SOLICITUD" | "CONSULTA" | "QUEJA" | "INCIDENCIA";
export type Prioridad = "BAJA" | "MEDIA" | "ALTA" | "CRITICA";
export const TIPOS_SERVICIO: TipoServicio[] = [
  "SOLICITUD",
  "CONSULTA",
  "QUEJA",
  "INCIDENCIA",
];
export const PRIORIDADES: Prioridad[] = ["BAJA", "MEDIA", "ALTA", "CRITICA"];
export const TIPO_LABEL: Record<TipoServicio, string> = {
  SOLICITUD: "Solicitud",
  CONSULTA: "Consulta",
  QUEJA: "Queja",
  INCIDENCIA: "Incidencia",
};
export const PRIORIDAD_LABEL: Record<Prioridad, string> = {
  BAJA: "Baja",
  MEDIA: "Media",
  ALTA: "Alta",
  CRITICA: "Crítica",
};
export interface Servicio {
  id: number;
  nombre: string;
  descripcion: string | null;
  requisitos: string[];
  plazo_dias: number;
  tipo: TipoServicio;
  instancia: "UGEL" | "DREA";
  prioridad: Prioridad;
  area_id: number | null;
  area: string | null;
  activo?: number;
}
export type EstadoSolicitud =
  | "REGISTRADA"
  | "DERIVADA"
  | "EN_ATENCION"
  | "OBSERVADA"
  | "ATENDIDA"
  | "CERRADA"
  | "ANULADA";
export const ESTADOS_SOLICITUD: EstadoSolicitud[] = [
  "REGISTRADA",
  "DERIVADA",
  "EN_ATENCION",
  "OBSERVADA",
  "ATENDIDA",
  "CERRADA",
  "ANULADA",
];
export const ESTADO_LABEL: Record<EstadoSolicitud, string> = {
  REGISTRADA: "Registrada",
  DERIVADA: "Derivada",
  EN_ATENCION: "En atención",
  OBSERVADA: "Observada",
  ATENDIDA: "Atendida",
  CERRADA: "Cerrada",
  ANULADA: "Anulada",
};
export type AccionSolicitud =
  | "derivar"
  | "escalar"
  | "iniciar"
  | "observar"
  | "atender"
  | "subsanar"
  | "cerrar"
  | "reabrir"
  | "anular";
export interface SolicitudItem {
  id: number;
  codigo: string;
  tipo: TipoServicio;
  asunto: string;
  prioridad: Prioridad;
  estado: EstadoSolicitud;
  instancia: "UGEL" | "DREA";
  fecha_limite: string | null;
  creado_en: string;
  actualizado_en: string;
  ugel: string;
  institucion: string;
  codigo_modular: string;
  servicio: string | null;
  area: string | null;
  solicitante_id: number;
  solicitante: string;
  responsable: string | null;
  satisfaccion: number | null;
  atendido_en: string | null;
  cerrado_en: string | null;
}
export interface EventoSolicitud {
  accion: string;
  estado_antes: EstadoSolicitud | null;
  estado_nuevo: EstadoSolicitud;
  comentario: string | null;
  detalle: Record<string, unknown> | null;
  creado_en: string;
  usuario: string;
  rol: Rol;
}
export interface SolicitudDetalle extends SolicitudItem {
  descripcion: string;
  respuesta: string | null;
  plazo_dias: number | null;
  hoy: string;
  historial: EventoSolicitud[];
  acciones: AccionSolicitud[];
  puede_comentar: boolean;
}

export type TipoActividad =
  "VISITA" | "CAPACITACION" | "REUNION" | "ASISTENCIA_TECNICA";
export const TIPOS_ACTIVIDAD: TipoActividad[] = [
  "VISITA",
  "CAPACITACION",
  "REUNION",
  "ASISTENCIA_TECNICA",
];
export const TIPO_ACTIVIDAD_LABEL: Record<TipoActividad, string> = {
  VISITA: "Visita",
  CAPACITACION: "Capacitación",
  REUNION: "Reunión",
  ASISTENCIA_TECNICA: "Asistencia técnica",
};
export type EstadoActividad = "PROGRAMADA" | "EJECUTADA" | "CANCELADA";
export const ESTADO_ACTIVIDAD_LABEL: Record<EstadoActividad, string> = {
  PROGRAMADA: "Programada",
  EJECUTADA: "Ejecutada",
  CANCELADA: "Cancelada",
};
export interface ActividadItem {
  id: number;
  tipo: TipoActividad;
  titulo: string;
  objetivo: string | null;
  estado: EstadoActividad;
  fecha_programada: string;
  fecha_ejecucion: string | null;
  participantes: number | null;
  ugel_id: number | null;
  ugel: string | null;
  institucion_id: number | null;
  institucion: string | null;
  codigo_modular: string | null;
  responsable_id: number;
  responsable: string;
  solicitud_id: number | null;
  solicitud_codigo: string | null;
  creado_en: string;
  compromisos_total: number;
  compromisos_cumplidos: number;
}
export interface Compromiso {
  id: number;
  descripcion: string;
  responsable: string | null;
  fecha_limite: string | null;
  cumplido: number;
  cumplido_en: string | null;
}
export interface ActividadDetalle extends ActividadItem {
  resultados: string | null;
  motivo_cancelacion: string | null;
  actualizado_en: string | null;
  creado_por: string | null;
  compromisos: Compromiso[];
  puede_gestionar: boolean;
  hoy: string;
}
