export const CARGOS = ["DIRECTOR", "ESPECIALISTA", "UGEL", "DREA"] as const;
export type Cargo = (typeof CARGOS)[number];

export interface SolicitudAccesoInput {
  nombres: string;
  dni: string;
  email: string;
  celular: string | null;
  cargo: Cargo;
  ugel_id: number;
  codigo_modular: string | null;
  nombre_institucion: string | null;
  motivo: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Valida el formulario de solicitud de acceso (spec 01, HU-01.1). */
export function validarSolicitudAcceso(
  body: unknown,
):
  | { ok: true; data: SolicitudAccesoInput }
  | { ok: false; campos: Record<string, string> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const campos: Record<string, string> = {};

  const nombres = txt(b.nombres);
  const dni = txt(b.dni);
  const email = txt(b.email).toLowerCase();
  const celular = txt(b.celular);
  const cargo = txt(b.cargo) as Cargo;
  const ugel_id = Number(b.ugel_id);
  const codigo_modular = txt(b.codigo_modular);
  const nombre_institucion = txt(b.nombre_institucion);
  const motivo = txt(b.motivo);

  if (nombres.length < 5 || nombres.length > 120)
    campos.nombres = "Ingresa nombres y apellidos completos";
  if (!/^\d{8}$/.test(dni)) campos.dni = "El DNI debe tener 8 dígitos";
  if (!EMAIL_RE.test(email) || email.length > 120)
    campos.email = "Correo inválido";
  if (celular && !/^9\d{8}$/.test(celular))
    campos.celular = "El celular debe tener 9 dígitos y empezar con 9";
  if (!CARGOS.includes(cargo)) campos.cargo = "Selecciona un cargo";
  if (!Number.isInteger(ugel_id) || ugel_id <= 0)
    campos.ugel_id = "Selecciona una UGEL";
  if (cargo === "DIRECTOR") {
    if (!/^\d{7}$/.test(codigo_modular))
      campos.codigo_modular = "El código modular debe tener 7 dígitos";
    if (nombre_institucion.length < 3)
      campos.nombre_institucion = "Ingresa el nombre de la institución";
  }
  if (motivo.length > 500) campos.motivo = "Máximo 500 caracteres";

  if (Object.keys(campos).length) return { ok: false, campos };
  return {
    ok: true,
    data: {
      nombres,
      dni,
      email,
      celular: celular || null,
      cargo,
      ugel_id,
      codigo_modular: cargo === "DIRECTOR" ? codigo_modular : null,
      nombre_institucion: cargo === "DIRECTOR" ? nombre_institucion : null,
      motivo: motivo || null,
    },
  };
}
