/**
 * Días hábiles en el Perú (spec 05, HU-05.1). Hora de Lima: UTC-5 todo el año (sin horario de verano).
 * Feriados nacionales: Ley 27444 cuenta plazos en días hábiles; se excluyen sábados, domingos y feriados.
 */
const FERIADOS_FIJOS = [
  "01-01", // Año Nuevo
  "05-01", // Día del Trabajo
  "06-07", // Batalla de Arica y Día de la Bandera
  "06-29", // San Pedro y San Pablo
  "07-23", // Día de la Fuerza Aérea del Perú
  "07-28", // Fiestas Patrias
  "07-29", // Fiestas Patrias
  "08-06", // Batalla de Junín
  "08-30", // Santa Rosa de Lima
  "10-08", // Combate de Angamos
  "11-01", // Todos los Santos
  "12-08", // Inmaculada Concepción
  "12-09", // Batalla de Ayacucho
  "12-25", // Navidad
];

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Domingo de Pascua (algoritmo anónimo gregoriano), en UTC. */
export function domingoDePascua(anio: number): Date {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(anio, mes - 1, dia));
}

const cacheFeriados = new Map<number, Set<string>>();
export function feriados(anio: number): Set<string> {
  let s = cacheFeriados.get(anio);
  if (!s) {
    const pascua = domingoDePascua(anio).getTime();
    const dia = 86_400_000;
    s = new Set([
      ...FERIADOS_FIJOS.map((f) => `${anio}-${f}`),
      iso(new Date(pascua - 3 * dia)), // Jueves Santo
      iso(new Date(pascua - 2 * dia)), // Viernes Santo
    ]);
    cacheFeriados.set(anio, s);
  }
  return s;
}

export function esDiaHabil(fecha: string): boolean {
  const d = new Date(`${fecha}T00:00:00Z`);
  const semana = d.getUTCDay();
  return (
    semana !== 0 && semana !== 6 && !feriados(d.getUTCFullYear()).has(fecha)
  );
}

/** Suma `n` días hábiles a una fecha AAAA-MM-DD (el día de inicio no cuenta). */
export function sumarDiasHabiles(desde: string, n: number): string {
  const d = new Date(`${desde}T00:00:00Z`);
  let restantes = n;
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (esDiaHabil(iso(d))) restantes--;
  }
  return iso(d);
}

/** Fecha de hoy en Lima (AAAA-MM-DD). */
export function hoyLima(ahora = new Date()): string {
  return iso(new Date(ahora.getTime() - 5 * 3_600_000));
}

/** Suma `n` días calendario a una fecha AAAA-MM-DD. */
export function sumarDias(desde: string, n: number): string {
  const d = new Date(`${desde}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}
