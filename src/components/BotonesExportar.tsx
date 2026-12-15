import { useState } from "react";
import { exportarExcel, exportarPDF, type Columna } from "../lib/exportar";

/** Botones Excel/PDF: piden las filas al servidor (con los filtros activos) y generan el archivo. */
export function BotonesExportar<T>({
  nombre,
  titulo,
  columnas,
  obtener,
}: {
  nombre: string;
  titulo: string;
  columnas: Columna<T>[];
  obtener: () => Promise<T[]>;
}) {
  const [ocupado, setOcupado] = useState<"" | "xlsx" | "pdf">("");
  const ejecutar = async (tipo: "xlsx" | "pdf") => {
    setOcupado(tipo);
    try {
      const filas = await obtener();
      await (tipo === "xlsx" ? exportarExcel : exportarPDF)(
        nombre,
        titulo,
        columnas,
        filas,
      );
    } finally {
      setOcupado("");
    }
  };
  return (
    <div className="fila">
      <button
        className="secundario"
        disabled={!!ocupado}
        onClick={() => ejecutar("xlsx")}
      >
        {ocupado === "xlsx" ? "Generando…" : "Excel"}
      </button>
      <button
        className="secundario"
        disabled={!!ocupado}
        onClick={() => ejecutar("pdf")}
      >
        {ocupado === "pdf" ? "Generando…" : "PDF"}
      </button>
    </div>
  );
}
