/**
 * Lector de CSV mínimo para la importación de instituciones (spec 03, HU-03.5).
 * Acepta coma o punto y coma (Excel en español usa ";"), comillas dobles y BOM.
 * Devuelve objetos con las claves del encabezado en minúsculas.
 */
export function leerCSV(texto: string): Record<string, string>[] {
  const limpio = texto.replace(/^\uFEFF/, "");
  const primera = limpio.split(/\r?\n/, 1)[0] ?? "";
  const sep =
    (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i];
    if (comillas) {
      if (ch === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) {
      fila.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && limpio[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += ch;
  }
  if (campo || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }

  const [cab, ...datos] = filas;
  if (!cab) return [];
  const claves = cab.map((c) => c.trim().toLowerCase());
  return datos
    .filter((f) => f.some((v) => v.trim()))
    .map((f) =>
      Object.fromEntries(claves.map((k, j) => [k, (f[j] ?? "").trim()])),
    );
}
