import type { EstadoSolicitud } from "./tipos";

export type TonoPlazo = "ok" | "pendiente" | "error" | "neutro";

const dia = 86_400_000;
const diasEntre = (desde: string, hasta: string) =>
  Math.round(
    (new Date(`${hasta}T00:00:00Z`).getTime() -
      new Date(`${desde}T00:00:00Z`).getTime()) /
      dia,
  );

/** Semáforo de plazo (spec 05, HU-05.2): verde, ámbar si vence en 2 días o menos, rojo si venció. */
export function semaforo(
  fechaLimite: string | null,
  estado: EstadoSolicitud,
  hoy: string,
): { tono: TonoPlazo; texto: string } {
  if (!fechaLimite) return { tono: "neutro", texto: "Sin plazo" };
  if (estado === "ATENDIDA" || estado === "CERRADA")
    return { tono: "neutro", texto: "Atendida" };
  if (estado === "ANULADA") return { tono: "neutro", texto: "—" };
  const restan = diasEntre(hoy, fechaLimite);
  if (restan < 0)
    return {
      tono: "error",
      texto: `Vencida hace ${-restan} día${restan === -1 ? "" : "s"}`,
    };
  if (restan === 0) return { tono: "pendiente", texto: "Vence hoy" };
  if (restan <= 2)
    return {
      tono: "pendiente",
      texto: `Vence en ${restan} día${restan === 1 ? "" : "s"}`,
    };
  return { tono: "ok", texto: `Vence el ${formatoFecha(fechaLimite)}` };
}

export function formatoFecha(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** Fecha y hora de D1 (UTC, "AAAA-MM-DD HH:MM:SS") en hora de Lima. */
export function formatoFechaHora(sqlUtc: string) {
  const d = new Date(`${sqlUtc.replace(" ", "T")}Z`);
  return d.toLocaleString("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
