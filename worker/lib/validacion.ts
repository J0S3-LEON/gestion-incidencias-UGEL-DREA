export const CARGOS = [
  "DIRECTOR",
  "DOCENTE",
  "ESPECIALISTA",
  "UGEL",
  "DREA",
] as const;
/** Cargos que piden los datos de la institución en la solicitud. */
const conInstitucion = (cargo: string) =>
  cargo === "DIRECTOR" || cargo === "DOCENTE";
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
  if (conInstitucion(cargo)) {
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
      codigo_modular: conInstitucion(cargo) ? codigo_modular : null,
      nombre_institucion: conInstitucion(cargo) ? nombre_institucion : null,
      motivo: motivo || null,
    },
  };
}

// ---- Spec 03: estructura institucional ----

export const NIVELES = [
  "INICIAL",
  "PRIMARIA",
  "SECUNDARIA",
  "CETPRO",
  "OTRO",
] as const;
export type Nivel = (typeof NIVELES)[number];

export interface InstitucionInput {
  codigo_modular: string;
  nombre: string;
  nivel: Nivel;
  distrito: string;
  ugel_id: number;
}

type Resultado<T> =
  | { ok: true; data: T }
  | { ok: false; campos: Record<string, string> };

/** Valida una institución educativa (spec 03, HU-03.3). El nivel se acepta en minúsculas. */
export function validarInstitucion(body: unknown): Resultado<InstitucionInput> {
  const b = (body ?? {}) as Record<string, unknown>;
  const campos: Record<string, string> = {};
  const codigo_modular = txt(b.codigo_modular);
  const nombre = txt(b.nombre).replace(/\s+/g, " ");
  const nivel = txt(b.nivel).toUpperCase() as Nivel;
  const distrito = txt(b.distrito).replace(/\s+/g, " ");
  const ugel_id = Number(b.ugel_id);

  if (!/^\d{7}$/.test(codigo_modular))
    campos.codigo_modular = "El código modular debe tener 7 dígitos";
  if (nombre.length < 3 || nombre.length > 200)
    campos.nombre = "El nombre debe tener entre 3 y 200 caracteres";
  if (!NIVELES.includes(nivel)) campos.nivel = "Nivel no válido";
  if (distrito.length < 3 || distrito.length > 80)
    campos.distrito = "El distrito debe tener entre 3 y 80 caracteres";
  if (!Number.isInteger(ugel_id) || ugel_id <= 0)
    campos.ugel_id = "Selecciona una UGEL";

  if (Object.keys(campos).length) return { ok: false, campos };
  return {
    ok: true,
    data: { codigo_modular, nombre, nivel, distrito, ugel_id },
  };
}

/** Valida una UGEL (spec 03, HU-03.1). El código se guarda en mayúsculas. */
export function validarUgel(
  body: unknown,
): Resultado<{ codigo: string; nombre: string; provincia: string }> {
  const b = (body ?? {}) as Record<string, unknown>;
  const campos: Record<string, string> = {};
  const codigo = txt(b.codigo).toUpperCase();
  const nombre = txt(b.nombre).replace(/\s+/g, " ");
  const provincia = txt(b.provincia).replace(/\s+/g, " ");
  if (!/^[A-Z0-9-]{3,40}$/.test(codigo))
    campos.codigo = "Usa de 3 a 40 letras, números o guiones";
  if (nombre.length < 3 || nombre.length > 100)
    campos.nombre = "El nombre debe tener entre 3 y 100 caracteres";
  if (provincia.length < 3 || provincia.length > 80)
    campos.provincia = "La provincia debe tener entre 3 y 80 caracteres";
  if (Object.keys(campos).length) return { ok: false, campos };
  return { ok: true, data: { codigo, nombre, provincia } };
}

/** Valida el nombre de un área (spec 03, HU-03.6). */
export function validarArea(body: unknown): Resultado<{ nombre: string }> {
  const nombre = txt((body as Record<string, unknown> | null)?.nombre).replace(
    /\s+/g,
    " ",
  );
  if (nombre.length < 3 || nombre.length > 100)
    return {
      ok: false,
      campos: { nombre: "El nombre debe tener entre 3 y 100 caracteres" },
    };
  return { ok: true, data: { nombre } };
}

// ---- Spec 04: catálogo de servicios ----

export const TIPOS_SERVICIO = [
  "SOLICITUD",
  "CONSULTA",
  "QUEJA",
  "INCIDENCIA",
] as const;
export const INSTANCIAS = ["UGEL", "DREA"] as const;
export const PRIORIDADES = ["BAJA", "MEDIA", "ALTA", "CRITICA"] as const;

export interface ServicioInput {
  nombre: string;
  descripcion: string | null;
  requisitos: string[];
  plazo_dias: number;
  tipo: (typeof TIPOS_SERVICIO)[number];
  instancia: (typeof INSTANCIAS)[number];
  prioridad: (typeof PRIORIDADES)[number];
  area_id: number;
}

const enLista = <T extends string>(lista: readonly T[], v: string) =>
  (lista as readonly string[]).includes(v) ? (v as T) : null;

/** Valida un servicio (spec 04, HU-04.2). Los requisitos llegan como lista o como texto, uno por línea. */
export function validarServicio(body: unknown): Resultado<ServicioInput> {
  const b = (body ?? {}) as Record<string, unknown>;
  const campos: Record<string, string> = {};
  const nombre = txt(b.nombre).replace(/\s+/g, " ");
  const descripcion = txt(b.descripcion);
  const crudos = Array.isArray(b.requisitos)
    ? b.requisitos
    : txt(b.requisitos).split(/\r?\n/);
  const requisitos = crudos
    .map((r) => txt(r).replace(/\s+/g, " "))
    .filter(Boolean);
  const plazo_dias = Number(b.plazo_dias);
  const tipo = enLista(TIPOS_SERVICIO, txt(b.tipo).toUpperCase());
  const instancia = enLista(INSTANCIAS, txt(b.instancia).toUpperCase());
  const prioridad = enLista(PRIORIDADES, txt(b.prioridad).toUpperCase());
  const area_id = Number(b.area_id);

  if (nombre.length < 5 || nombre.length > 120)
    campos.nombre = "El nombre debe tener entre 5 y 120 caracteres";
  if (descripcion.length > 1000) campos.descripcion = "Máximo 1 000 caracteres";
  if (requisitos.length > 20) campos.requisitos = "Máximo 20 requisitos";
  else if (requisitos.some((r) => r.length > 200))
    campos.requisitos = "Cada requisito puede tener hasta 200 caracteres";
  if (!Number.isInteger(plazo_dias) || plazo_dias < 1 || plazo_dias > 90)
    campos.plazo_dias = "El plazo debe estar entre 1 y 90 días hábiles";
  if (!tipo) campos.tipo = "Tipo no válido";
  if (!instancia) campos.instancia = "Indica si atiende la UGEL o la DREA";
  if (!prioridad) campos.prioridad = "Prioridad no válida";
  if (!Number.isInteger(area_id) || area_id <= 0)
    campos.area_id = "Selecciona el área responsable";

  if (Object.keys(campos).length) return { ok: false, campos };
  return {
    ok: true,
    data: {
      nombre,
      descripcion: descripcion || null,
      requisitos,
      plazo_dias,
      tipo: tipo!,
      instancia: instancia!,
      prioridad: prioridad!,
      area_id,
    },
  };
}
