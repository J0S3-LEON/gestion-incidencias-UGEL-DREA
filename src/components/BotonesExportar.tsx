import { useState } from "react";
import { FileSpreadsheetIcon, FileTextIcon } from "lucide-react";
import { avisar } from "../lib/avisos";
import { exportarExcel, exportarPDF, type Columna } from "../lib/exportar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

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
    const formato = tipo === "xlsx" ? "Excel" : "PDF";
    const trabajo = (async () => {
      const filas = await obtener();
      await (tipo === "xlsx" ? exportarExcel : exportarPDF)(
        nombre,
        titulo,
        columnas,
        filas,
      );
      return filas.length;
    })();
    try {
      await avisar.promesa(trabajo, {
        cargando: `Generando ${formato}…`,
        exito: (n) => ({
          title: `${formato} listo`,
          description: `${n} registros exportados.`,
        }),
        error: () => ({
          title: "No se pudo generar el archivo",
          description: "Revisa tu conexión e inténtalo de nuevo.",
        }),
      });
    } catch {
      // el aviso de error ya se mostró
    } finally {
      setOcupado("");
    }
  };
  return (
    <>
      <Button
        variant="outline"
        disabled={!!ocupado}
        onClick={() => ejecutar("xlsx")}
      >
        {ocupado === "xlsx" ? <Spinner /> : <FileSpreadsheetIcon />} Excel
      </Button>
      <Button
        variant="outline"
        disabled={!!ocupado}
        onClick={() => ejecutar("pdf")}
      >
        {ocupado === "pdf" ? <Spinner /> : <FileTextIcon />} PDF
      </Button>
    </>
  );
}
