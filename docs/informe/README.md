# Informe final

- `informe-final.docx` / `informe-final.pdf`: informe en formato APA 7.
- `figuras/`: capturas del sistema, de la infraestructura y diagramas exportados a PNG.
- `diagramas/`: fuentes SVG de los diagramas (C4, modelo de datos, estados y CI/CD).
  Se regeneran con `python docs/informe/diagramas/generar.py`; los PNG se obtienen abriendo cada SVG en un navegador a escala 2×.

Las capturas del sistema se tomaron sobre una copia local con los datos de `seed/ejemplos.sql` y una sesión simulada
(`vite.capturas.config.ts`, `scripts/capturas/`), el mismo entorno que usan las pruebas E2E (`npm run e2e`).
