import { describe, expect, it } from "vitest";
import { validarSolicitudAcceso } from "../worker/lib/validacion";
import { solicitudValida } from "./helpers";

describe("validarSolicitudAcceso (unitaria, spec 01 HU-01.1)", () => {
  it("acepta una solicitud correcta y normaliza el correo", () => {
    const r = validarSolicitudAcceso(
      solicitudValida({ email: "  Maria@Test.PE " }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.email).toBe("maria@test.pe");
  });

  it("rechaza DNI, celular y correo inválidos con detalle por campo", () => {
    const r = validarSolicitudAcceso(
      solicitudValida({ dni: "123", celular: "12345", email: "x@" }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(Object.keys(r.campos).sort()).toEqual(["celular", "dni", "email"]);
  });

  it("exige código modular de 7 dígitos e institución solo para DIRECTOR", () => {
    const dir = validarSolicitudAcceso(
      solicitudValida({ codigo_modular: "12", nombre_institucion: "" }),
    );
    expect(dir.ok).toBe(false);
    const esp = validarSolicitudAcceso(
      solicitudValida({
        cargo: "ESPECIALISTA",
        codigo_modular: "",
        nombre_institucion: "",
      }),
    );
    expect(esp.ok).toBe(true);
    if (esp.ok) expect(esp.data.codigo_modular).toBeNull();
  });

  it("no acepta cargos fuera de la lista (no se puede pedir ADMIN)", () => {
    expect(validarSolicitudAcceso(solicitudValida({ cargo: "ADMIN" })).ok).toBe(
      false,
    );
  });
});

describe("leerCSV (unitaria, spec 03 HU-03.5)", () => {
  it("detecta punto y coma, respeta comillas, quita BOM y filas vacías", async () => {
    const { leerCSV } = await import("../src/lib/csv");
    const filas = leerCSV(
      '\uFEFFCodigo_Modular;Nombre;Nivel\r\n0500001;"I.E. ""San Juan""; Anexo";primaria\r\n\r\n0500002;I.E. Dos;INICIAL',
    );
    expect(filas).toEqual([
      { codigo_modular: "0500001", nombre: 'I.E. "San Juan"; Anexo', nivel: "primaria" },
      { codigo_modular: "0500002", nombre: "I.E. Dos", nivel: "INICIAL" },
    ]);
  });
});
