import type { Usuario } from "../env";
import type { SolicitudFlujo } from "./flujo";

/** Avisos que genera una acción sobre una solicitud. Se completa en la spec 06. */
export async function notificacionesDe(
  _db: D1Database,
  _accion: string,
  _s: SolicitudFlujo & { id: number; codigo: string },
  _yo: Usuario,
): Promise<D1PreparedStatement[]> {
  return [];
}
