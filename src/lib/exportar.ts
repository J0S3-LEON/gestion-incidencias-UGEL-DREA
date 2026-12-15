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

/** Una tabla de un reporte con varias secciones (spec 09). */
export interface Hoja {
  titulo: string;
  columnas: string[];
  filas: (string | number | null)[][];
}

/** Libro de Excel con una hoja por sección. */
export async function exportarExcelHojas(nombre: string, hojas: Hoja[]) {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  libro.creator = "DREA Ayacucho";
  for (const h of hojas) {
    const hoja = libro.addWorksheet(h.titulo.slice(0, 31));
    hoja.columns = h.columnas.map((c, i) => ({
      header: c,
      width: i === 0 ? 34 : Math.max(12, c.length + 2),
    }));
    h.filas.forEach((f) => hoja.addRow(f.map((v) => v ?? "")));
    const cab = hoja.getRow(1);
    cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cab.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F4E8C" },
    };
    hoja.views = [{ state: "frozen", ySplit: 1 }];
  }
  const buffer = await libro.xlsx.writeBuffer();
  descargar(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${nombre}-${fecha()}.xlsx`,
  );
}

/** PDF con una tabla por sección, una tras otra. */
export async function exportarPDFHojas(
  nombre: string,
  titulo: string,
  subtitulo: string,
  hojas: Hoja[],
) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(14);
  doc.text(`DREA Ayacucho · ${titulo}`, 40, 40);
  doc.setFontSize(9);
  doc.text(
    `${subtitulo} · Generado: ${new Date().toLocaleString("es-PE")}`,
    40,
    56,
  );
  let y = 76;
  for (const h of hojas) {
    if (y > doc.internal.pageSize.getHeight() - 100) {
      doc.addPage();
      y = 40;
    }
    doc.setFontSize(11);
    doc.text(h.titulo, 40, y);
    autoTable(doc, {
      startY: y + 6,
      head: [h.columnas],
      body: h.filas.map((f) => f.map((v) => (v === null ? "—" : String(v)))),
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [31, 78, 140] },
    });
    y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 24;
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(
      `Página ${i} de ${n}`,
      doc.internal.pageSize.getWidth() - 90,
      doc.internal.pageSize.getHeight() - 20,
    );
  }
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
