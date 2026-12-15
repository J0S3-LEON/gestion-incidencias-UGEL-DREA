import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";
import { validarServicio } from "../worker/lib/validacion";
import { catalogoParaAsistente, type ServicioCatalogo } from "../worker/lib/servicios";

const E = env as unknown as { DB: D1Database; CACHE: KVNamespace };
const DB = E.DB;
const DREA = "uid-drea400|drea400@test.pe|1";
const DIRECTOR = "uid-dir400|dir400@test.pe|1";

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      "INSERT OR IGNORE INTO area (id, nombre, activo) VALUES (400,'Administración Prueba',1),(401,'Área Inactiva',0)",
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id) VALUES
       (400,'uid-drea400','drea400@test.pe','Funcionaria DREA','DREA',NULL),
       (401,'uid-dir400','dir400@test.pe','Director Cuatrocientos','DIRECTOR',1)`,
    ),
  ]);
});

const servicio = (over: Record<string, unknown> = {}) => ({
  nombre: "Constancia de prueba",
  descripcion: "Para pruebas",
  requisitos: ["Copia de DNI", "  Solicitud  firmada "],
  plazo_dias: 5,
  tipo: "solicitud",
  instancia: "UGEL",
  prioridad: "MEDIA",
  area_id: 400,
  ...over,
});
const enviar = (path: string, body: unknown, method = "POST", token = TOKEN.admin) =>
  llamar(`/admin/servicios${path}`, { method, token, body });

describe("Validación (unitaria, spec 04)", () => {
  it("normaliza requisitos y mayúsculas, y detalla cada campo inválido", () => {
    const ok = validarServicio(servicio({ requisitos: "Copia de DNI\n\n Boleta " }));
    expect(ok.ok && ok.data).toMatchObject({
      tipo: "SOLICITUD",
      requisitos: ["Copia de DNI", "Boleta"],
    });
    const mal = validarServicio({ nombre: "X", plazo_dias: 0, tipo: "OTRO" });
    expect(!mal.ok && Object.keys(mal.campos).sort()).toEqual([
      "area_id",
      "instancia",
      "nombre",
      "plazo_dias",
      "prioridad",
      "tipo",
    ]);
  });

  it("el contexto del asistente respeta el límite de caracteres", () => {
    const s: ServicioCatalogo = {
      id: 1,
      nombre: "Servicio",
      descripcion: null,
      requisitos: ["DNI"],
      plazo_dias: 3,
      tipo: "SOLICITUD",
      instancia: "UGEL",
      prioridad: "MEDIA",
      area_id: 1,
      area: "Administración",
    };
    const texto = catalogoParaAsistente(Array(100).fill(s), 500);
    expect(texto.length).toBeLessThanOrEqual(500);
    expect(texto).toContain("plazo 3 días hábiles");
  });
});

describe("HU-04.1 a HU-04.3 Catálogo", () => {
  it("DREA crea un servicio; el catálogo público lo muestra y la caché se invalida", async () => {
    await llamar("/publico/servicios"); // llena la caché KV
    expect(await E.CACHE.get("publico:servicios:v1")).not.toBeNull();

    const r = await enviar("", servicio(), "POST", DREA);
    expect(r.status).toBe(201);
    expect(await E.CACHE.get("publico:servicios:v1")).toBeNull();

    const pub = await llamar("/publico/servicios");
    expect(pub.headers.get("cache-control")).toContain("max-age=300");
    const lista = (await pub.json()) as { nombre: string; requisitos: string[]; area: string }[];
    expect(lista.find((s) => s.nombre === "Constancia de prueba")).toMatchObject({
      requisitos: ["Copia de DNI", "Solicitud firmada"],
      area: "Administración Prueba",
    });
  });

  it("rechaza nombre repetido (sin distinguir mayúsculas), área inactiva y datos inválidos", async () => {
    expect((await enviar("", servicio({ nombre: "CONSTANCIA DE PRUEBA" }))).status).toBe(409);
    const inactiva = await enviar("", servicio({ nombre: "Otro servicio", area_id: 401 }));
    expect(inactiva.status).toBe(400);
    expect(((await inactiva.json()) as { campos: object }).campos).toHaveProperty("area_id");
    expect((await enviar("", servicio({ nombre: "Otro", plazo_dias: 120 }))).status).toBe(400);
  });

  it("edita, desactiva con motivo y lo oculta del catálogo; queda auditado", async () => {
    const { id } = (await DB.prepare(
      "SELECT id FROM servicio WHERE nombre = 'Constancia de prueba'",
    ).first<{ id: number }>())!;
    expect(
      (await enviar(`/${id}`, servicio({ plazo_dias: 8, tipo: "CONSULTA" }), "PATCH")).status,
    ).toBe(200);
    const a = await DB.prepare(
      "SELECT detalle FROM auditoria WHERE entidad = 'servicio' AND entidad_id = ?1 AND accion = 'ACTUALIZAR'",
    )
      .bind(id)
      .first<{ detalle: string }>();
    expect(JSON.parse(a!.detalle)).toMatchObject({
      antes: { plazo_dias: 5 },
      despues: { plazo_dias: 8, tipo: "CONSULTA" },
    });

    expect((await enviar(`/${id}/desactivar`, {})).status).toBe(400);
    expect((await enviar(`/${id}/desactivar`, { motivo: "Ya no se brinda" })).status).toBe(200);
    expect((await enviar(`/${id}/desactivar`, { motivo: "Otra vez" })).status).toBe(409);
    const lista = (await (await llamar("/publico/servicios")).json()) as { id: number }[];
    expect(lista.some((s) => s.id === id)).toBe(false);

    const admin = (await (
      await llamar("/admin/servicios?activo=0", { token: TOKEN.admin })
    ).json()) as { id: number }[];
    expect(admin.some((s) => s.id === id)).toBe(true);
  });

  it("UGEL y DIRECTOR no administran el catálogo", async () => {
    expect((await llamar("/admin/servicios", { token: TOKEN.ugel1 })).status).toBe(403);
    expect((await enviar("", servicio({ nombre: "Intento" }), "POST", DIRECTOR)).status).toBe(403);
  });
});
