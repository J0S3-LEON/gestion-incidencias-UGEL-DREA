import type { Env } from "../env";

/** Clave KV del catálogo público (spec 04, HU-04.1). Se borra en cada cambio. */
export const CACHE_SERVICIOS = "publico:servicios:v1";

export interface ServicioCatalogo {
  id: number;
  nombre: string;
  descripcion: string | null;
  requisitos: string[];
  plazo_dias: number;
  tipo: string;
  instancia: string;
  prioridad: string;
  area_id: number | null;
  area: string | null;
}

/** Convierte el texto guardado (un requisito por línea) en lista. */
export const aLista = (texto: string | null) =>
  (texto ?? "")
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean);

/** Catálogo de servicios activos, desde KV o, si no está, desde D1 (y lo guarda 1 h). */
export async function catalogoServicios(
  env: Pick<Env, "DB" | "CACHE">,
): Promise<ServicioCatalogo[]> {
  const enCache = await env.CACHE.get<ServicioCatalogo[]>(
    CACHE_SERVICIOS,
    "json",
  );
  if (enCache) return enCache;
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.nombre, s.descripcion, s.requisitos, s.plazo_dias, s.tipo, s.instancia, s.prioridad,
            s.area_id, a.nombre AS area
     FROM servicio s LEFT JOIN area a ON a.id = s.area_id
     WHERE s.activo = 1 ORDER BY s.tipo, s.nombre`,
  ).all<Omit<ServicioCatalogo, "requisitos"> & { requisitos: string | null }>();
  const catalogo = results.map((s) => ({ ...s, requisitos: aLista(s.requisitos) }));
  await env.CACHE.put(CACHE_SERVICIOS, JSON.stringify(catalogo), {
    expirationTtl: 3600,
  });
  return catalogo;
}

/** Resumen del catálogo para el asistente (spec 04, HU-04.5), limitado a `max` caracteres. */
export function catalogoParaAsistente(
  catalogo: ServicioCatalogo[],
  max = 8000,
): string {
  let texto = "";
  for (const s of catalogo) {
    const linea =
      `- ${s.nombre} (${s.tipo.toLowerCase()}; atiende la ${s.instancia}` +
      `${s.area ? `, área de ${s.area}` : ""}; plazo ${s.plazo_dias} días hábiles)` +
      (s.requisitos.length ? `. Requisitos: ${s.requisitos.join("; ")}` : "") +
      "\n";
    if (texto.length + linea.length > max) break;
    texto += linea;
  }
  return texto;
}
