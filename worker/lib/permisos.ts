import type { Rol, Usuario } from "../env";

/** Roles que cada revisor puede asignar (specs 01 y 02). Solo un ADMIN crea otro ADMIN. */
export function rolesAsignables(rol: Rol): Rol[] {
  if (rol === "ADMIN")
    return ["ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR", "DOCENTE"];
  if (rol === "DREA")
    return ["DREA", "UGEL", "ESPECIALISTA", "DIRECTOR", "DOCENTE"];
  if (rol === "UGEL") return ["ESPECIALISTA", "DIRECTOR", "DOCENTE"];
  return [];
}

/** ¿Puede `yo` modificar al usuario `otro`? (spec 02, sección 2) */
export function puedeGestionar(
  yo: Usuario,
  otro: Pick<Usuario, "id" | "rol" | "ugel_id">,
): boolean {
  if (yo.id === otro.id) return false;
  if (yo.rol === "ADMIN") return true;
  if (yo.rol === "DREA") return otro.rol !== "ADMIN";
  if (yo.rol === "UGEL")
    return (
      otro.ugel_id === yo.ugel_id &&
      ["DIRECTOR", "ESPECIALISTA", "DOCENTE"].includes(otro.rol)
    );
  return false;
}

/** Los roles de alcance regional no llevan UGEL; el resto sí. */
export const rolSinUgel = (rol: Rol) => rol === "ADMIN" || rol === "DREA";

/** Directores y docentes pertenecen a una institución educativa y la necesitan. */
export const rolConInstitucion = (rol: Rol) =>
  rol === "DIRECTOR" || rol === "DOCENTE";
