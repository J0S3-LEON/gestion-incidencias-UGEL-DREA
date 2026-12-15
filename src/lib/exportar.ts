/** Exportación a Excel y PDF en el navegador. Las librerías se cargan solo al exportar. */
export interface Columna<T> {
  titulo: string;
  valor: (fila: T) => string | number | null | undefined;
  ancho?: number;
}

const fecha = () => new Date().toISOString().slice(0, 10);

export async function exportarExcel<T>(
  nombre: string,
  titulo: string,
  columnas: Columna<T>[],
  filas: T[],
) {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  libro.creator = "DREA Ayacucho";
  const hoja = libro.addWorksheet(titulo.slice(0, 31));
  hoja.columns = columnas.map((c) => ({
    header: c.titulo,
    width: c.ancho ?? 20,
  }));
  filas.forEach((f) => hoja.addRow(columnas.map((c) => c.valor(f) ?? "")));
  const cab = hoja.getRow(1);
  cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cab.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E8C" },
  };
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  hoja.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columnas.length },
  };
  const buffer = await libro.xlsx.writeBuffer();
  descargar(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${nombre}-${fecha()}.xlsx`,
  );
}

export async function exportarPDF<T>(
  nombre: string,
  titulo: string,
  columnas: Columna<T>[],
  filas: T[],
) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(13);
  doc.text(`DREA Ayacucho · ${titulo}`, 40, 40);
  doc.setFontSize(9);
  doc.text(
    `Generado: ${new Date().toLocaleString("es-PE")} · ${filas.length} registros`,
    40,
    56,
  );
  autoTable(doc, {
    startY: 70,
    head: [columnas.map((c) => c.titulo)],
    body: filas.map((f) => columnas.map((c) => String(c.valor(f) ?? ""))),
    styles: { fontSize: 7.5, cellPadding: 3 },
    headStyles: { fillColor: [31, 78, 140] },
    didDrawPage: () => {
      const n = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.text(
        `Página ${n}`,
        doc.internal.pageSize.getWidth() - 70,
        doc.internal.pageSize.getHeight() - 20,
      );
    },
  });
  descargar(doc.output("blob"), `${nombre}-${fecha()}.pdf`);
}

function descargar(blob: Blob, archivo: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: archivo,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
