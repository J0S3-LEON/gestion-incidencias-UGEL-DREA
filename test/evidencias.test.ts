import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { TOKEN, llamar } from "./helpers";
import { detectarFormato } from "../worker/routes/evidencias";

const DB = (env as unknown as { DB: D1Database }).DB;
const R2 = (env as unknown as { EVIDENCIAS: R2Bucket }).EVIDENCIAS;
const T = {
  docente: "uid-doc800|doc800@test.pe|1",
  esp: "uid-esp801|esp801@test.pe|1",
  otro: "uid-esp802|esp802@test.pe|1",
  ugel1: TOKEN.ugel1,
};

const PDF = new TextEncoder().encode("%PDF-1.4\n% prueba\n");
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);

function subir(
  token: string,
  campos: Record<string, string>,
  archivo?: { nombre: string; datos: Uint8Array },
) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.set(k, v);
  if (archivo) form.set("archivo", new File([archivo.datos], archivo.nombre));
  return (exports as unknown as { default: Fetcher }).default.fetch(
    "https://drea.test/api/evidencias",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    },
  );
}

let solicitudId = 0;
let actividadId = 0;

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id)
       VALUES (800,'0808000','I.E. Evidencias','INICIAL','Ayacucho',1)`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (800,'uid-doc800','doc800@test.pe','Docente Evidencias','DOCENTE',1,800),
       (801,'uid-esp801','esp801@test.pe','Especialista Evidencias','ESPECIALISTA',1,NULL),
       (802,'uid-esp802','esp802@test.pe','Especialista Huanta Evid','ESPECIALISTA',2,NULL)`,
    ),
  ]);
  const s = await DB.prepare(
    `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, estado, institucion_id, ugel_id, solicitante_id, responsable_id, fecha_limite)
     VALUES ('EVI-1','INCIDENCIA','Techo dañado por lluvias','Filtraciones en el aula 3','DERIVADA',800,1,800,801,'2027-01-30') RETURNING id`,
  ).first<{ id: number }>();
  solicitudId = s!.id;
  const a = await DB.prepare(
    `INSERT INTO actividad (tipo, titulo, institucion_id, ugel_id, responsable_id, fecha_programada, estado)
     VALUES ('VISITA','Visita con acta',800,1,801,'2026-12-01','EJECUTADA') RETURNING id`,
  ).first<{ id: number }>();
  actividadId = a!.id;
});

describe("Formatos (unitaria, HU-08.1)", () => {
  it("valida extensión y firma del contenido", () => {
    expect(detectarFormato("acta.PDF", PDF)).toMatchObject({
      ext: "pdf",
      mime: "application/pdf",
    });
    expect(
      detectarFormato("foto.jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
    ).toMatchObject({ ext: "jpg" });
    expect(detectarFormato("falso.pdf", PNG)).toHaveProperty("error");
    expect(detectarFormato("script.exe", PDF)).toHaveProperty("error");
  });
});

describe("HU-08.1 a HU-08.4 Evidencias de una solicitud", () => {
  it("sube a R2, deja historial y avisa; se descarga con cabeceras seguras; se elimina", async () => {
    const r = await subir(
      T.docente,
      { solicitud_id: String(solicitudId), descripcion: "Foto del techo" },
      { nombre: "techo.png", datos: PNG },
    );
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: number };
    const fila = await DB.prepare(
      "SELECT r2_key, mime, bytes FROM evidencia WHERE id = ?",
    )
      .bind(id)
      .first<{ r2_key: string; mime: string; bytes: number }>();
    expect(fila!.r2_key).toMatch(
      new RegExp(`^solicitudes/${solicitudId}/[0-9a-f-]{36}\\.png$`),
    );
    expect(fila!.mime).toBe("image/png");
    expect(await R2.head(fila!.r2_key)).not.toBeNull();

    const hist = await DB.prepare(
      "SELECT accion, comentario FROM solicitud_historial WHERE solicitud_id = ? ORDER BY id DESC",
    )
      .bind(solicitudId)
      .first();
    expect(hist).toEqual({ accion: "adjuntar", comentario: "Foto del techo" });
    const aviso = await DB.prepare(
      "SELECT tipo FROM notificacion WHERE usuario_id = 801 AND solicitud_id = ? ORDER BY id DESC",
    )
      .bind(solicitudId)
      .first();
    expect(aviso).toEqual({ tipo: "adjuntar" });

    // lista
    const l = (await (
      await llamar(`/evidencias?solicitud_id=${solicitudId}`, { token: T.esp })
    ).json()) as {
      datos: { id: number; puede_eliminar: boolean }[];
      puede_subir: boolean;
    };
    expect(l.puede_subir).toBe(true);
    expect(l.datos.find((x) => x.id === id)?.puede_eliminar).toBe(false); // ni la subió ni es gestor

    // descarga
    const d = await llamar(`/evidencias/${id}/archivo`, { token: T.esp });
    expect(d.status).toBe(200);
    expect(d.headers.get("content-type")).toBe("image/png");
    expect(d.headers.get("x-content-type-options")).toBe("nosniff");
    expect(d.headers.get("content-security-policy")).toBe("sandbox");
    expect(d.headers.get("content-disposition")).toMatch(/^inline/);
    expect(new Uint8Array(await d.arrayBuffer())).toEqual(PNG);
    expect(
      (await llamar(`/evidencias/${id}/archivo`, { token: T.otro })).status,
    ).toBe(404);

    // eliminar
    expect(
      (await llamar(`/evidencias/${id}`, { method: "DELETE", token: T.esp }))
        .status,
    ).toBe(403);
    expect(
      (
        await llamar(`/evidencias/${id}`, {
          method: "DELETE",
          token: T.docente,
        })
      ).status,
    ).toBe(200);
    expect(await R2.head(fila!.r2_key)).toBeNull();
    expect(
      await DB.prepare("SELECT 1 FROM evidencia WHERE id = ?").bind(id).first(),
    ).toBeNull();
  });

  it("rechaza formatos falsos, ajenos, sin destino y en solicitudes cerradas", async () => {
    const sid = { solicitud_id: String(solicitudId) };
    expect(
      (await subir(T.docente, sid, { nombre: "falso.pdf", datos: PNG })).status,
    ).toBe(415);
    expect(
      (await subir(T.docente, sid, { nombre: "virus.exe", datos: PDF })).status,
    ).toBe(415);
    expect((await subir(T.docente, sid)).status).toBe(400);
    expect(
      (await subir(T.docente, {}, { nombre: "a.pdf", datos: PDF })).status,
    ).toBe(400);
    expect(
      (await subir(T.otro, sid, { nombre: "a.pdf", datos: PDF })).status,
    ).toBe(404);
    const grande = new Uint8Array(10 * 1024 * 1024 + 1);
    grande.set(PDF);
    expect(
      (await subir(T.docente, sid, { nombre: "grande.pdf", datos: grande }))
        .status,
    ).toBe(413);

    const cerrada = await DB.prepare(
      `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, estado, institucion_id, ugel_id, solicitante_id)
       VALUES ('EVI-2','CONSULTA','Consulta cerrada','Ya fue atendida','CERRADA',800,1,800) RETURNING id`,
    ).first<{ id: number }>();
    expect(
      (
        await subir(
          T.docente,
          { solicitud_id: String(cerrada!.id) },
          { nombre: "a.pdf", datos: PDF },
        )
      ).status,
    ).toBe(403);
  });
});

describe("Evidencias de una actividad", () => {
  it("las sube quien gestiona; el director solo las ve; el gestor UGEL elimina", async () => {
    const aid = { actividad_id: String(actividadId) };
    expect(
      (await subir(T.docente, aid, { nombre: "acta.pdf", datos: PDF })).status,
    ).toBe(403); // la ve (es de su institución) pero no la gestiona;
    const r = await subir(T.esp, aid, {
      nombre: "acta firmada.pdf",
      datos: PDF,
    });
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: number };
    const d = await llamar(`/evidencias/${id}/archivo`, { token: T.ugel1 });
    expect(d.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''acta%20firmada.pdf",
    );
    const audit = await DB.prepare(
      "SELECT accion FROM auditoria WHERE entidad = 'actividad' AND entidad_id = ? ORDER BY id DESC",
    )
      .bind(actividadId)
      .first();
    expect(audit).toEqual({ accion: "adjuntar" });
    expect(
      (await llamar(`/evidencias/${id}`, { method: "DELETE", token: T.ugel1 }))
        .status,
    ).toBe(200);
  });
});
