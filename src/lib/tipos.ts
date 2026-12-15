export type Rol = "ADMIN" | "DREA" | "UGEL" | "ESPECIALISTA" | "DIRECTOR";
export interface Usuario { id: number; nombres: string; rol: Rol; ugel_id: number | null; institucion_id: number | null }
export interface Me { uid: string; email: string; usuario: Usuario | null }
export interface Ugel { id: number; nombre: string; provincia: string }
export interface Institucion { id: number; codigo_modular: string; nombre: string; nivel: string; distrito: string; ugel_id: number }
export interface SolicitudAcceso {
  id: number; codigo: string; nombres: string; dni: string; email: string; celular: string | null;
  cargo: Rol; ugel_id: number; ugel: string; codigo_modular: string | null; nombre_institucion: string | null;
  motivo: string | null; estado: "PENDIENTE" | "APROBADA" | "RECHAZADA"; comentario_revision: string | null;
  creado_en: string; revisado_en: string | null;
}
export const ROL_LABEL: Record<Rol, string> = {
  ADMIN: "Administrador", DREA: "Funcionario DREA", UGEL: "Funcionario UGEL", ESPECIALISTA: "Especialista", DIRECTOR: "Director(a)",
};
