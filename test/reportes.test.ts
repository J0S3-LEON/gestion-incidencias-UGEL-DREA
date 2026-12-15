import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";

const DB = (env as unknown as { DB: D1Database }).DB;
const KV = (env as unknown as { CACHE: KVNamespace }).CACHE;
const T = {
  esp: "uid-esp900|esp900@test.pe|1",
  director: "uid-dir901|dir901@test.pe|1",
  docente: "uid-doc902|doc902@test.pe|1",
  admin: TOKEN.admin,
};
const R = "desde=2026-01-01&hasta=2026-03-31";

beforeAll(async () => {
  // UGEL 900 exclusiva de esta prueba: los números son exactos.
  await DB.batch([
    DB.prepare(
      "INSERT OR IGNORE INTO ugel (id, codigo, nombre, provincia) VALUES (900, 'UGEL-RPT', 'UGEL Reportes', 'Prueba')",
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES
       (900,'0809000','I.E. Reporte A','PRIMARIA','X',900),(901,'0809001','I.E. Reporte B','PRIMARIA','X',900)`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (900,'uid-esp900','esp900@test.pe','Especialista Reportes','ESPECIALISTA',900,NULL),
       (901,'uid-dir901','dir901@test.pe','Director Reporte A','DIRECTOR',900,900),
       (902,'uid-doc902','doc902@test.pe','Docente Reporte','DOCENTE',900,900)`,
    ),
    DB.prepare(
      `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, estado, institucion_id, ugel_id, solicitante_id,
         fecha_limite, creado_en, atendido_en, satisfaccion) VALUES
       -- atendida en plazo (2 días), satisfacción 5
       ('RP-1','SOLICITUD','A','d','CERRADA',900,900,901,'2026-01-10','2026-01-05 15:00:00','2026-01-07 15:00:00',5),
       -- atendida fuera de plazo (10 días), satisfacción 3
       ('RP-2','QUEJA','B','d','CERRADA',900,900,901,'2026-02-05','2026-02-01 15:00:00','2026-02-11 15:00:00',3),
       -- vencida abierta
       ('RP-3','INCIDENCIA','C','d','EN_ATENCION',901,900,901,'2026-03-05','2026-03-01 15:00:00',NULL,NULL),
       -- anulada
       ('RP-4','INCIDENCIA','D','d','ANULADA',900,900,901,'2026-03-20','2026-03-10 15:00:00',NULL,NULL),
       -- fuera del rango
       ('RP-5','SOLICITUD','E','d','REGISTRADA',900,900,901,'2026-06-20','2026-06-10 15:00:00',NULL,NULL)`,
    ),
    DB.prepare(
      `INSERT INTO actividad (id, tipo, titulo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, participantes) VALUES
       (900,'VISITA','V1',900,900,900,'2026-01-15','EJECUTADA',10),
       (901,'CAPACITACION','C1',NULL,900,900,'2026-02-15','EJECUTADA',30),
       (902,'VISITA','V2',901,900,900,'2026-02-20','CANCELADA',NULL),
       (903,'VISITA','V3',901,900,900,'2026-03-02','PROGRAMADA',NULL)`,
    ),
    DB.prepare(
      `INSERT INTO compromiso (actividad_id, descripcion, cumplido) VALUES
       (900,'c1',1),(900,'c2',0),(900,'c3',1),(901,'c4',1)`,
    ),
  ]);
});

type Rep = {
  solicitudes: Record<string, unknown> & {
    tendencia: { mes: string; registradas: number; atendidas: number }[];
  };
  actividades: Record<string, unknown>;
};

describe("HU-09.1 y HU-09.2 Indicadores", () => {
  it("calcula los indicadores de la UGEL del especialista", async () => {
    const r = await llamar(`/reportes?${R}`, { token: T.esp });
    expect(r.status).toBe(200);
    const d = (await r.json()) as Rep;
    expect(d.solicitudes).toMatchObject({
      total: 4,
      atendidas: 2,
      anuladas: 1,
      en_plazo: 1,
      pct_en_plazo: 50,
      dias_promedio: 6,
      satisfaccion: 4,
      calificaciones: 2,
      vencidas: 1,
      pct_atendidas: 66.7,
    });
    expect(d.solicitudes.tendencia).toEqual([
      { mes: "2026-01", registradas: 1, atendidas: 1 },
      { mes: "2026-02", registradas: 1, atendidas: 1 },
      { mes: "2026-03", registradas: 2, atendidas: 0 },
    ]);
    expect(d.solicitudes.por_tipo).toEqual([
      { clave: "INCIDENCIA", n: 2 },
      { clave: "QUEJA", n: 1 },
      { clave: "SOLICITUD", n: 1 },
    ]);
    expect(d.actividades).toMatchObject({
      total: 4,
      ejecutadas: 2,
      canceladas: 1,
      pendientes_registro: 1,
      participantes: 40,
      pct_ejecucion: 66.7,
      compromisos: 4,
      compromisos_cumplidos: 3,
      pct_compromisos: 75,
    });
  });

  it("el director solo ve su institución; ADMIN filtra por UGEL; el docente no entra", async () => {
    const dir = (await (
      await llamar(`/reportes?${R}`, { token: T.director })
    ).json()) as Rep;
    expect(dir.solicitudes.total).toBe(3); // RP-3 es de la I.E. B
    expect(dir.actividades.total).toBe(1);
    const adm = (await (
      await llamar(`/reportes?${R}&ugel_id=900`, { token: T.admin })
    ).json()) as Rep;
    expect(adm.solicitudes.total).toBe(4);
    expect((await llamar(`/reportes?${R}`, { token: T.docente })).status).toBe(
      403,
    );
  });
});

describe("HU-09.3 y HU-09.4 Filtros y caché", () => {
  it("valida el rango", async () => {
    expect(
      (
        await llamar("/reportes?desde=2026-05-01&hasta=2026-01-01", {
          token: T.esp,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await llamar("/reportes?desde=2020-01-01&hasta=2026-01-01", {
          token: T.esp,
        })
      ).status,
    ).toBe(400);
    expect(
      (await llamar("/reportes?desde=ayer", { token: T.esp })).status,
    ).toBe(400);
  });

  it("guarda en KV y responde HIT la segunda vez", async () => {
    const q = "/reportes?desde=2026-01-01&hasta=2026-01-31";
    const a = await llamar(q, { token: T.esp });
    expect(a.headers.get("x-cache")).toBe("MISS");
    await a.json();
    // waitUntil puede terminar después de la respuesta: se espera a que aparezca la clave.
    for (
      let i = 0;
      i < 20 && !(await KV.get("reporte:v1:ugel900:2026-01-01:2026-01-31"));
      i++
    )
      await new Promise((r) => setTimeout(r, 25));
    const b = await llamar(q, { token: T.esp });
    expect(b.headers.get("x-cache")).toBe("HIT");
    expect(((await b.json()) as Rep).solicitudes.total).toBe(1);
  });
});

describe("HU-09.5 Detalle por institución", () => {
  it("agrupa por institución dentro del alcance", async () => {
    const filas = (await (
      await llamar(`/reportes/instituciones?${R}`, { token: T.esp })
    ).json()) as {
      codigo_modular: string;
      solicitudes: number;
      en_plazo: number;
      vencidas: number;
      actividades_ejecutadas: number;
    }[];
    expect(filas).toEqual([
      expect.objectContaining({
        codigo_modular: "0809000",
        solicitudes: 3,
        en_plazo: 1,
        vencidas: 0,
        actividades_ejecutadas: 1,
      }),
      expect.objectContaining({
        codigo_modular: "0809001",
        solicitudes: 1,
        vencidas: 1,
        actividades_ejecutadas: 0,
      }),
    ]);
  });
});
