import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";
import {
  domingoDePascua,
  esDiaHabil,
  hoyLima,
  sumarDiasHabiles,
} from "../worker/lib/fechas";
import { accionesPermitidas, type SolicitudFlujo } from "../worker/lib/flujo";
import type { Usuario } from "../worker/env";

const DB = (env as unknown as { DB: D1Database }).DB;
const T = {
  director: "uid-dir500|dir500@test.pe|1",
  docente: "uid-doc501|doc501@test.pe|1",
  esp1: "uid-esp502|esp502@test.pe|1",
  esp2: "uid-esp503|esp503@test.pe|1",
  drea: "uid-drea504|drea504@test.pe|1",
  ugel1: TOKEN.ugel1,
  admin: TOKEN.admin,
};

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES
       (500,'0805000','I.E. Flujo','PRIMARIA','Ayacucho',1),(501,'0805001','I.E. Huanta Flujo','PRIMARIA','Huanta',2)`,
    ),
    DB.prepare(
      "INSERT OR IGNORE INTO area (id, nombre) VALUES (500,'Área Flujo')",
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO servicio (id, nombre, plazo_dias, area_id, tipo, instancia, prioridad) VALUES
       (500,'Servicio UGEL de prueba',5,500,'SOLICITUD','UGEL','MEDIA'),
       (501,'Servicio DREA de prueba',3,500,'INCIDENCIA','DREA','ALTA')`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (500,'uid-dir500','dir500@test.pe','Directora Flujo','DIRECTOR',1,500),
       (501,'uid-doc501','doc501@test.pe','Docente Flujo','DOCENTE',1,500),
       (502,'uid-esp502','esp502@test.pe','Especialista Huamanga','ESPECIALISTA',1,NULL),
       (503,'uid-esp503','esp503@test.pe','Especialista Huanta','ESPECIALISTA',2,NULL),
       (504,'uid-drea504','drea504@test.pe','Funcionario DREA Flujo','DREA',NULL,NULL)`,
    ),
  ]);
});

const crear = (token: string, over: Record<string, unknown> = {}) =>
  llamar("/solicitudes", {
    method: "POST",
    token,
    body: {
      servicio_id: 500,
      asunto: "Falta mobiliario en aula",
      descripcion: "Necesitamos 20 carpetas para el segundo grado.",
      ...over,
    },
  });
const accion = (id: number, a: string, token: string, body: unknown = {}) =>
  llamar(`/solicitudes/${id}/${a}`, { method: "POST", token, body });
const detalle = async (id: number, token: string) =>
  (await (await llamar(`/solicitudes/${id}`, { token })).json()) as {
    estado: string;
    instancia: string;
    acciones: string[];
    historial: { accion: string }[];
  };

describe("Días hábiles (unitaria, HU-05.1)", () => {
  it("salta fines de semana y feriados nacionales, incluido Jueves y Viernes Santo", () => {
    expect(domingoDePascua(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(domingoDePascua(2027).toISOString().slice(0, 10)).toBe("2027-03-28");
    expect(esDiaHabil("2026-04-02")).toBe(false); // Jueves Santo
    expect(esDiaHabil("2026-12-09")).toBe(false); // Batalla de Ayacucho
    expect(esDiaHabil("2026-12-12")).toBe(false); // sábado
    expect(esDiaHabil("2026-12-10")).toBe(true);
    // viernes 4 + 3 hábiles: lun 7, (mar 8 y mié 9 feriados), jue 10, vie 11
    expect(sumarDiasHabiles("2026-12-04", 3)).toBe("2026-12-11");
  });

  it("usa la fecha de Lima (UTC-5)", () => {
    expect(hoyLima(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-14");
    expect(hoyLima(new Date("2026-12-15T06:00:00Z"))).toBe("2026-12-15");
  });
});

describe("Flujo (unitaria, sección 3)", () => {
  const s: SolicitudFlujo = {
    estado: "REGISTRADA",
    instancia: "UGEL",
    ugel_id: 1,
    institucion_id: 500,
    solicitante_id: 501,
    responsable_id: null,
  };
  const u = (over: Partial<Usuario>) =>
    ({
      id: 0,
      rol: "DOCENTE",
      ugel_id: 1,
      institucion_id: 500,
      ...over,
    }) as Usuario;

  it("cada papel ve solo sus acciones", () => {
    expect(accionesPermitidas(u({ id: 501 }), s)).toEqual(["anular"]);
    expect(accionesPermitidas(u({ id: 2, rol: "UGEL" }), s)).toEqual([
      "derivar",
      "escalar",
      "anular",
    ]);
    expect(
      accionesPermitidas(u({ id: 9, rol: "UGEL", ugel_id: 2 }), s),
    ).toEqual([]);
    expect(
      accionesPermitidas(u({ id: 502, rol: "ESPECIALISTA" }), {
        ...s,
        estado: "DERIVADA",
        responsable_id: 502,
      }),
    ).toEqual(["escalar", "iniciar"]);
    expect(
      accionesPermitidas(u({ id: 500, rol: "DIRECTOR" }), {
        ...s,
        estado: "ATENDIDA",
      }),
    ).toEqual(["cerrar", "reabrir"]);
  });
});

describe("HU-05.1 a HU-05.6 Flujo completo (integración)", () => {
  it("registrar → derivar → observar → subsanar → atender → cerrar", async () => {
    const r = await crear(T.docente, { institucion_id: 501 }); // se ignora: usa la suya
    expect(r.status).toBe(201);
    const { id, codigo, fecha_limite } = (await r.json()) as {
      id: number;
      codigo: string;
      fecha_limite: string;
    };
    expect(codigo).toMatch(/^SOL-\d{4}-\d{6}$/);
    expect(fecha_limite).toBe(sumarDiasHabiles(hoyLima(), 5));
    const fila = await DB.prepare(
      "SELECT institucion_id, ugel_id, instancia, tipo, area_id FROM solicitud WHERE id = ?",
    )
      .bind(id)
      .first();
    expect(fila).toEqual({
      institucion_id: 500,
      ugel_id: 1,
      instancia: "UGEL",
      tipo: "SOLICITUD",
      area_id: 500,
    });

    // visibilidad
    expect(
      (await llamar(`/solicitudes/${id}`, { token: T.director })).status,
    ).toBe(200);
    expect((await llamar(`/solicitudes/${id}`, { token: T.esp2 })).status).toBe(
      404,
    );
    const porDerivar = (await (
      await llamar("/solicitudes?vista=por_derivar", { token: T.ugel1 })
    ).json()) as { datos: { id: number }[] };
    expect(porDerivar.datos.some((x) => x.id === id)).toBe(true);

    // derivar
    expect(
      (await accion(id, "derivar", T.docente, { responsable_id: 502 })).status,
    ).toBe(403);
    expect(
      (await accion(id, "derivar", T.ugel1, { responsable_id: 503 })).status,
    ).toBe(400);
    const cand = (await (
      await llamar(`/solicitudes/${id}/responsables`, { token: T.ugel1 })
    ).json()) as { id: number }[];
    expect(cand.map((x) => x.id)).toContain(502);
    expect(cand.map((x) => x.id)).not.toContain(503);
    expect(
      (
        await accion(id, "derivar", T.ugel1, {
          responsable_id: 502,
          prioridad: "ALTA",
        })
      ).status,
    ).toBe(200);

    // atender con observación
    expect(
      (await accion(id, "observar", T.esp1, { comentario: "Falta" })).status,
    ).toBe(409);
    expect((await accion(id, "iniciar", T.esp1)).status).toBe(200);
    expect((await accion(id, "observar", T.esp1, {})).status).toBe(400);
    expect(
      (
        await accion(id, "observar", T.esp1, {
          comentario: "Adjunte el inventario",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await accion(id, "subsanar", T.director, {
          comentario: "Inventario enviado",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await accion(id, "atender", T.esp1, {
          respuesta: "Se entregarán 20 carpetas",
        })
      ).status,
    ).toBe(200);
    expect((await detalle(id, T.docente)).acciones).toEqual([
      "cerrar",
      "reabrir",
    ]);

    expect(
      (await accion(id, "cerrar", T.director, { satisfaccion: 6 })).status,
    ).toBe(400);
    expect(
      (await accion(id, "cerrar", T.director, { satisfaccion: 5 })).status,
    ).toBe(200);
    expect(
      (await accion(id, "anular", T.docente, { motivo: "Ya no" })).status,
    ).toBe(409);

    const d = await detalle(id, T.admin);
    expect(d.estado).toBe("CERRADA");
    expect(d.historial.map((h) => h.accion)).toEqual([
      "crear",
      "derivar",
      "iniciar",
      "observar",
      "subsanar",
      "atender",
      "cerrar",
    ]);
    expect(
      await DB.prepare(
        "SELECT prioridad, satisfaccion, respuesta FROM solicitud WHERE id = ?",
      )
        .bind(id)
        .first(),
    ).toEqual({
      prioridad: "ALTA",
      satisfaccion: 5,
      respuesta: "Se entregarán 20 carpetas",
    });
  });

  it("escalar a la DREA: la UGEL deja de gestionarla y la DREA la deriva a su personal", async () => {
    const { id } = (await (await crear(T.director)).json()) as { id: number };
    expect(
      (await accion(id, "escalar", T.ugel1, { comentario: "x" })).status,
    ).toBe(400);
    expect(
      (
        await accion(id, "escalar", T.ugel1, {
          comentario: "Requiere presupuesto regional",
        })
      ).status,
    ).toBe(200);
    const d = await detalle(id, T.drea);
    expect([d.estado, d.instancia]).toEqual(["REGISTRADA", "DREA"]);
    expect(
      (await accion(id, "derivar", T.ugel1, { responsable_id: 502 })).status,
    ).toBe(403);
    expect(
      (await accion(id, "derivar", T.drea, { responsable_id: 502 })).status,
    ).toBe(400);
    expect(
      (await accion(id, "derivar", T.drea, { responsable_id: 504 })).status,
    ).toBe(200);
  });

  it("anular exige motivo; el solicitante anula la suya mientras no esté en atención", async () => {
    const { id } = (await (await crear(T.docente)).json()) as { id: number };
    expect((await accion(id, "anular", T.docente, {})).status).toBe(400);
    expect(
      (
        await accion(id, "anular", T.docente, {
          motivo: "Registrada por error",
        })
      ).status,
    ).toBe(200);
  });

  it("alcance al registrar y servicio de instancia DREA", async () => {
    expect((await crear(T.esp1, { institucion_id: 501 })).status).toBe(403);
    expect((await crear(T.esp1, { institucion_id: 500 })).status).toBe(201);
    const r = await crear(T.director, { servicio_id: 501 });
    const { id } = (await r.json()) as { id: number };
    expect((await detalle(id, T.drea)).instancia).toBe("DREA");
    const mal = await crear(T.director, { servicio_id: 999, asunto: "x" });
    expect(
      Object.keys(((await mal.json()) as { campos: object }).campos).sort(),
    ).toEqual(["asunto", "servicio_id"]);
  });

  it("vista de vencidas y búsqueda por código", async () => {
    await DB.prepare(
      `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, estado, servicio_id, institucion_id, ugel_id, solicitante_id, fecha_limite)
       VALUES ('SOL-2020-999999','INCIDENCIA','Vencida de prueba','Descripción larga','DERIVADA',500,500,1,501,'2020-01-10')`,
    ).run();
    const v = (await (
      await llamar("/solicitudes?vista=vencidas", { token: T.director })
    ).json()) as { datos: { codigo: string }[] };
    expect(v.datos.map((x) => x.codigo)).toContain("SOL-2020-999999");
    const b = (await (
      await llamar("/solicitudes?q=sol-2020-999999", { token: T.admin })
    ).json()) as { total: number };
    expect(b.total).toBe(1);
  });

  it("un cambio que no ocurrió no deja historial (guarda changes() > 0)", async () => {
    await DB.batch([
      DB.prepare("UPDATE solicitud SET estado = estado WHERE id = -1"),
      DB.prepare(
        "INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_nuevo) SELECT 1, 1, 'prueba', 'X' WHERE changes() > 0",
      ),
    ]);
    const n = await DB.prepare(
      "SELECT COUNT(*) AS n FROM solicitud_historial WHERE accion = 'prueba'",
    ).first<{ n: number }>();
    expect(n!.n).toBe(0);
  });
});
