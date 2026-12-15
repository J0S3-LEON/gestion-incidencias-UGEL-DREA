import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";
import { validarInstitucion, validarUgel } from "../worker/lib/validacion";

const E = env as unknown as { DB: D1Database; CACHE: KVNamespace };
const DB = E.DB;
const BASE = "/admin/estructura";
const DIRECTOR = "uid-dir100|dir100@test.pe|1";

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES
       (100,'0600100','I.E. Con Director','PRIMARIA','Ayacucho',1),
       (101,'0600101','I.E. Sin Usuarios','SECUNDARIA','Huanta',2)`,
    ),
    DB.prepare(
      "INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES (100,'uid-dir100','dir100@test.pe','Director Cien','DIRECTOR',1,100)",
    ),
  ]);
});

const enviar = (
  path: string,
  body: unknown,
  method = "POST",
  token = TOKEN.admin,
) => llamar(`${BASE}${path}`, { method, token, body });

const ie = (over: Record<string, unknown> = {}) => ({
  codigo_modular: "0600200",
  nombre: "I.E. Nueva",
  nivel: "inicial",
  distrito: "Carmen Alto",
  ugel_id: 1,
  ...over,
});

describe("Validación (unitaria, spec 03)", () => {
  it("normaliza nivel y espacios, y detalla cada campo inválido", () => {
    const ok = validarInstitucion(ie({ nombre: "  I.E.   Nueva " }));
    expect(ok).toEqual({
      ok: true,
      data: { ...ie(), nombre: "I.E. Nueva", nivel: "INICIAL" },
    });
    const mal = validarInstitucion({ codigo_modular: "12", nivel: "X" });
    expect(!mal.ok && Object.keys(mal.campos).sort()).toEqual([
      "codigo_modular",
      "distrito",
      "nivel",
      "nombre",
      "ugel_id",
    ]);
    expect(validarUgel({ codigo: "ugel-x", nombre: "UGEL X", provincia: "Xx" }).ok).toBe(false);
  });
});

describe("HU-03.1 UGEL", () => {
  it("lista con totales, crea, edita, rechaza duplicados e invalida la caché pública", async () => {
    await llamar("/publico/ugel"); // llena la caché KV
    expect(await E.CACHE.get("publico:ugel:v1")).not.toBeNull();

    const lista = (await (
      await llamar(`${BASE}/ugel`, { token: TOKEN.admin })
    ).json()) as { id: number; instituciones: number; usuarios: number }[];
    expect(lista.find((g) => g.id === 1)!.usuarios).toBeGreaterThan(0);

    const r = await enviar("/ugel", { codigo: "ugel-prueba", nombre: "UGEL Prueba", provincia: "Prueba" });
    expect(r.status).toBe(201);
    expect(await E.CACHE.get("publico:ugel:v1")).toBeNull();
    const { id } = (await r.json()) as { id: number };
    expect(
      (await DB.prepare("SELECT codigo FROM ugel WHERE id = ?1").bind(id).first()),
    ).toEqual({ codigo: "UGEL-PRUEBA" });

    expect(
      (await enviar("/ugel", { codigo: "UGEL-PRUEBA", nombre: "Otra", provincia: "Otra" })).status,
    ).toBe(409);
    expect(
      (await enviar(`/ugel/${id}`, { codigo: "UGEL-PRUEBA", nombre: "UGEL Prueba 2", provincia: "Prueba" }, "PATCH")).status,
    ).toBe(200);
  });

  it("UGEL y DIRECTOR no administran UGEL ni áreas", async () => {
    expect((await llamar(`${BASE}/ugel`, { token: TOKEN.ugel1 })).status).toBe(403);
    expect((await llamar(`${BASE}/areas`, { token: TOKEN.ugel1 })).status).toBe(403);
    expect((await llamar(`${BASE}/instituciones`, { token: DIRECTOR })).status).toBe(403);
  });
});

describe("HU-03.2 y HU-03.3 Instituciones", () => {
  it("UGEL solo ve las suyas aunque pida otra; búsqueda por código modular", async () => {
    const r = await llamar(`${BASE}/instituciones?ugel_id=2`, { token: TOKEN.ugel1 });
    const j = (await r.json()) as { datos: { ugel_id: number }[] };
    expect(j.datos.length).toBeGreaterThan(0);
    expect(j.datos.every((i) => i.ugel_id === 1)).toBe(true);

    const b = (await (
      await llamar(`${BASE}/instituciones?q=0600100`, { token: TOKEN.admin })
    ).json()) as { datos: { nombre: string; usuarios: number }[] };
    expect(b.datos).toMatchObject([{ nombre: "I.E. Con Director", usuarios: 1 }]);
  });

  it("crea con validación, rechaza código repetido y alcance ajeno", async () => {
    expect((await enviar("/instituciones", ie({ codigo_modular: "x" }))).status).toBe(400);
    expect((await enviar("/instituciones", ie())).status).toBe(201);
    expect((await enviar("/instituciones", ie())).status).toBe(409);
    expect(
      (await enviar("/instituciones", ie({ codigo_modular: "0600201", ugel_id: 2 }), "POST", TOKEN.ugel1)).status,
    ).toBe(403);
    expect(
      (await enviar("/instituciones", ie({ codigo_modular: "0600202" }), "POST", TOKEN.ugel1)).status,
    ).toBe(201);
  });

  it("no cambia de UGEL una institución con usuarios; sí una sin dependientes", async () => {
    expect(
      (await enviar("/instituciones/100", ie({ codigo_modular: "0600100", ugel_id: 2 }), "PATCH")).status,
    ).toBe(409);
    expect(
      (await enviar("/instituciones/101", ie({ codigo_modular: "0600101", ugel_id: 1 }), "PATCH")).status,
    ).toBe(200);
    const a = await DB.prepare(
      "SELECT detalle FROM auditoria WHERE entidad = 'institucion' AND entidad_id = 101 AND accion = 'ACTUALIZAR'",
    ).first<{ detalle: string }>();
    expect(JSON.parse(a!.detalle).antes.ugel_id).toBe(2);
  });
});

describe("HU-03.4 Desactivar y reactivar", () => {
  it("exige motivo, bloquea si tiene usuarios activos y oculta la inactiva del catálogo", async () => {
    expect((await enviar("/instituciones/101/desactivar", {})).status).toBe(400);
    expect(
      (await enviar("/instituciones/100/desactivar", { motivo: "Cierre de local" })).status,
    ).toBe(409);
    expect(
      (await enviar("/instituciones/101/desactivar", { motivo: "Cierre de local" })).status,
    ).toBe(200);

    const cat = (await (
      await llamar("/catalogos/instituciones?ugel_id=1", { token: DIRECTOR })
    ).json()) as { id: number }[];
    expect(cat.some((i) => i.id === 101)).toBe(false);

    // spec 02: no se asigna una institución inactiva a un director
    expect(
      (
        await llamar("/admin/usuarios/100", {
          method: "PATCH",
          token: TOKEN.admin,
          body: { rol: "DIRECTOR", ugel_id: 1, institucion_id: 101 },
        })
      ).status,
    ).toBe(400);

    expect(
      (await enviar("/instituciones/101/reactivar", { motivo: "Reapertura" })).status,
    ).toBe(200);
  });
});

describe("HU-03.5 Importar CSV", () => {
  it("crea, actualiza y reporta errores por fila sin detener el lote", async () => {
    const r = await enviar("/instituciones/importar", {
      inicio: 2,
      filas: [
        { codigo_modular: "0700001", nombre: "I.E. Importada 1", nivel: "primaria", distrito: "Ayacucho", ugel: "UGEL-HUAMANGA" },
        { codigo_modular: "0600100", nombre: "I.E. Con Director (renombrada)", nivel: "PRIMARIA", distrito: "Ayacucho", ugel: "ugel-huamanga" },
        { codigo_modular: "0700002", nombre: "I.E. Sin UGEL válida", nivel: "PRIMARIA", distrito: "Ayacucho", ugel: "UGEL-NO" },
        { codigo_modular: "0700001", nombre: "Repetida", nivel: "PRIMARIA", distrito: "Ayacucho", ugel: "UGEL-HUAMANGA" },
        { codigo_modular: "0600101", nombre: "Moverla", nivel: "PRIMARIA", distrito: "Huanta", ugel: "UGEL-HUANTA" },
        { codigo_modular: "12", nombre: "", nivel: "", distrito: "", ugel: "UGEL-HUAMANGA" },
      ],
    });
    expect(r.status).toBe(200);
    const j = (await r.json()) as { creadas: number; actualizadas: number; errores: { fila: number }[] };
    expect(j.creadas).toBe(1);
    expect(j.actualizadas).toBe(1);
    expect(j.errores.map((e) => e.fila)).toEqual([4, 5, 6, 7]);
    expect(
      await DB.prepare("SELECT nombre, ugel_id FROM institucion WHERE codigo_modular = '0600100'").first(),
    ).toEqual({ nombre: "I.E. Con Director (renombrada)", ugel_id: 1 });
    expect(
      await DB.prepare("SELECT nivel FROM institucion WHERE codigo_modular = '0700001'").first(),
    ).toEqual({ nivel: "PRIMARIA" });
  });

  it("un UGEL importa sin columna ugel y no puede cargar filas de otra UGEL", async () => {
    const r = await enviar(
      "/instituciones/importar",
      {
        filas: [
          { codigo_modular: "0700010", nombre: "I.E. De Huamanga", nivel: "INICIAL", distrito: "Jesús Nazareno" },
          { codigo_modular: "0700011", nombre: "I.E. De Huanta", nivel: "INICIAL", distrito: "Huanta", ugel: "UGEL-HUANTA" },
        ],
      },
      "POST",
      TOKEN.ugel1,
    );
    const j = (await r.json()) as { creadas: number; errores: { fila: number; error: string }[] };
    expect(j.creadas).toBe(1);
    expect(j.errores).toEqual([{ fila: 3, error: "La UGEL no es la tuya" }]);
  });

  it("rechaza lotes vacíos o de más de 500 filas", async () => {
    expect((await enviar("/instituciones/importar", { filas: [] })).status).toBe(400);
    expect(
      (await enviar("/instituciones/importar", { filas: Array(501).fill({}) })).status,
    ).toBe(400);
  });
});

describe("HU-03.6 Áreas", () => {
  it("crea, rechaza duplicados, desactiva y la oculta del catálogo", async () => {
    const r = await enviar("/areas", { nombre: "Gestión de Prueba" });
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: number };
    expect((await enviar("/areas", { nombre: "Gestión de Prueba" })).status).toBe(409);
    expect((await enviar(`/areas/${id}/desactivar`, {})).status).toBe(200);
    expect((await enviar(`/areas/${id}/desactivar`, {})).status).toBe(409);
    const cat = (await (
      await llamar("/catalogos/areas", { token: DIRECTOR })
    ).json()) as { id: number }[];
    expect(cat.some((a) => a.id === id)).toBe(false);
  });
});
