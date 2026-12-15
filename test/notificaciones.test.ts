import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";
import { enviarRecordatorios } from "../worker/lib/notificaciones";
import { hoyLima, sumarDiasHabiles } from "../worker/lib/fechas";

const DB = (env as unknown as { DB: D1Database }).DB;
const T = {
  director: "uid-dir600|dir600@test.pe|1",
  docente: "uid-doc601|doc601@test.pe|1",
  esp: "uid-esp602|esp602@test.pe|1",
  ugelB: "uid-ugel603|ugel603@test.pe|1",
  ugel1: TOKEN.ugel1,
};

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id)
       VALUES (600,'0806000','I.E. Avisos','SECUNDARIA','Ayacucho',1)`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO servicio (id, nombre, plazo_dias, tipo, instancia, prioridad)
       VALUES (600,'Servicio avisos',2,'CONSULTA','UGEL','BAJA')`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (600,'uid-dir600','dir600@test.pe','Director Avisos','DIRECTOR',1,600),
       (601,'uid-doc601','doc601@test.pe','Docente Avisos','DOCENTE',1,600),
       (602,'uid-esp602','esp602@test.pe','Especialista Avisos','ESPECIALISTA',1,NULL),
       (603,'uid-ugel603','ugel603@test.pe','Otro usuario UGEL 1','UGEL',1,NULL)`,
    ),
  ]);
});

type Notif = {
  id: number;
  mensaje: string;
  enlace: string;
  leida: number;
  tipo: string;
};
const bandeja = async (token: string) =>
  (await (await llamar("/notificaciones", { token })).json()) as {
    datos: Notif[];
    no_leidas: number;
  };
const accion = (id: number, a: string, token: string, body: unknown = {}) =>
  llamar(`/solicitudes/${id}/${a}`, { method: "POST", token, body });
const crear = async (token = T.docente) =>
  (await (
    await llamar("/solicitudes", {
      method: "POST",
      token,
      body: {
        servicio_id: 600,
        asunto: "Consulta sobre horas lectivas",
        descripcion: "¿Cuántas horas corresponden al área de inglés?",
      },
    })
  ).json()) as { id: number; codigo: string };

describe("HU-06.1 Avisos automáticos", () => {
  it("cada evento avisa a quien le toca, nunca a quien actuó", async () => {
    const antes = (await bandeja(T.ugelB)).no_leidas;
    const { id, codigo } = await crear();

    // registrar → gestores UGEL de esa UGEL
    const g = await bandeja(T.ugelB);
    expect(g.no_leidas).toBe(antes + 1);
    expect(g.datos[0]).toMatchObject({
      enlace: `#solicitudes/${id}`,
      tipo: "crear",
    });
    expect(g.datos[0].mensaje).toContain(codigo);
    expect(
      (await bandeja(T.docente)).datos.some((n) => n.mensaje.includes(codigo)),
    ).toBe(false);

    // derivar → responsable y solicitante, con mensajes distintos
    await accion(id, "derivar", T.ugel1, { responsable_id: 602 });
    const esp = await bandeja(T.esp);
    expect(esp.datos[0].mensaje).toMatch(/te asignó/);
    expect((await bandeja(T.docente)).datos[0].mensaje).toMatch(/fue derivada/);

    // observar → solicitante y directores de la institución
    await accion(id, "iniciar", T.esp);
    await accion(id, "observar", T.esp, {
      comentario: "Indique el nivel educativo",
    });
    expect((await bandeja(T.director)).datos[0].tipo).toBe("observar");
    expect((await bandeja(T.docente)).datos[0].tipo).toBe("observar");

    // subsanar (lo hace el director) → responsable
    await accion(id, "subsanar", T.director, {
      comentario: "Es nivel secundaria",
    });
    expect((await bandeja(T.esp)).datos[0].tipo).toBe("subsanar");
  });

  it("una acción rechazada no genera avisos", async () => {
    const { id } = await crear();
    const antes = (await bandeja(T.esp)).datos.length;
    expect((await accion(id, "iniciar", T.esp)).status).toBe(403);
    expect((await bandeja(T.esp)).datos.length).toBe(antes);
  });
});

describe("HU-06.2 Bandeja de notificaciones", () => {
  it("marcar una, marcar todas y no tocar las ajenas", async () => {
    await crear();
    const b = await bandeja(T.ugelB);
    expect(b.no_leidas).toBeGreaterThan(0);
    const una = b.datos.find((n) => !n.leida)!;
    expect(
      (
        await llamar(`/notificaciones/${una.id}/leer`, {
          method: "POST",
          token: T.esp,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await llamar(`/notificaciones/${una.id}/leer`, {
          method: "POST",
          token: T.ugelB,
        })
      ).status,
    ).toBe(200);
    const c = (await (
      await llamar("/notificaciones/contador", { token: T.ugelB })
    ).json()) as {
      no_leidas: number;
    };
    expect(c.no_leidas).toBe(b.no_leidas - 1);
    await llamar("/notificaciones/leer-todas", {
      method: "POST",
      token: T.ugelB,
    });
    expect((await bandeja(T.ugelB)).no_leidas).toBe(0);
  });
});

describe("HU-06.3 Comentarios", () => {
  it("queda en el historial sin cambiar el estado y avisa a la otra parte", async () => {
    const { id } = await crear();
    await accion(id, "derivar", T.ugel1, { responsable_id: 602 });
    const r = await llamar(`/solicitudes/${id}/comentarios`, {
      method: "POST",
      token: T.esp,
      body: { comentario: "Lo reviso mañana a primera hora" },
    });
    expect(r.status).toBe(201);
    const d = (await (
      await llamar(`/solicitudes/${id}`, { token: T.docente })
    ).json()) as {
      estado: string;
      historial: { accion: string; comentario: string }[];
    };
    expect(d.estado).toBe("DERIVADA");
    expect(d.historial.at(-1)).toMatchObject({ accion: "comentar" });
    expect((await bandeja(T.docente)).datos[0].tipo).toBe("comentar");
    expect(
      (
        await llamar(`/solicitudes/${id}/comentarios`, {
          method: "POST",
          token: T.esp,
          body: { comentario: "x" },
        })
      ).status,
    ).toBe(400);
  });

  it("no se comenta una solicitud anulada ni una ajena", async () => {
    const { id } = await crear();
    await accion(id, "anular", T.docente, { motivo: "Duplicada por error" });
    const r = await llamar(`/solicitudes/${id}/comentarios`, {
      method: "POST",
      token: T.docente,
      body: { comentario: "¿Sigue vigente?" },
    });
    expect(r.status).toBe(409);
    const otro = await llamar(`/solicitudes/${id}/comentarios`, {
      method: "POST",
      token: "uid-esp503|esp503@test.pe|1",
      body: { comentario: "Hola" },
    });
    expect([401, 403, 404]).toContain(otro.status);
  });
});

describe("HU-06.4 Resumen de seguimiento", () => {
  it("cuenta por atender, por derivar y mis abiertas según el rol", async () => {
    const { id } = await crear();
    await accion(id, "derivar", T.ugel1, { responsable_id: 602 });
    await crear();
    const r = (q: string) =>
      llamar("/solicitudes/resumen", { token: q }).then((x) => x.json());
    const esp = (await r(T.esp)) as Record<string, number>;
    const ugel = (await r(T.ugelB)) as Record<string, number | boolean>;
    const doc = (await r(T.docente)) as Record<
      string,
      number | boolean | object
    >;
    expect(esp.por_atender).toBeGreaterThanOrEqual(1);
    expect(ugel.gestor).toBe(true);
    expect(ugel.por_derivar).toBeGreaterThanOrEqual(1);
    expect(doc.gestor).toBe(false);
    expect(doc.por_derivar).toBe(0);
    expect(doc.mis_abiertas).toBeGreaterThanOrEqual(2);
    expect(
      (doc.por_estado as Record<string, number>).REGISTRADA,
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("HU-06.5 Recordatorios de plazo", () => {
  it("avisa por vencer y vencidas una sola vez, y no corre en feriados", async () => {
    const hoy = "2026-12-14"; // lunes hábil
    await DB.batch([
      DB.prepare(
        `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, estado, servicio_id, institucion_id, ugel_id,
           solicitante_id, responsable_id, fecha_limite) VALUES
         ('REC-1','CONSULTA','Vence hoy','Descripción de prueba','EN_ATENCION',600,600,1,601,602,?1),
         ('REC-2','CONSULTA','Vence mañana','Descripción de prueba','DERIVADA',600,600,1,601,602,?2),
         ('REC-3','CONSULTA','Ya vencida','Descripción de prueba','EN_ATENCION',600,600,1,601,602,'2026-12-01'),
         ('REC-4','CONSULTA','Atendida','Descripción de prueba','ATENDIDA',600,600,1,601,602,?1),
         ('REC-5','CONSULTA','Lejana','Descripción de prueba','DERIVADA',600,600,1,601,602,'2027-01-20')`,
      ).bind(hoy, sumarDiasHabiles(hoy, 1)),
    ]);
    const n = await enviarRecordatorios(DB, hoy);
    const { results } = await DB.prepare(
      `SELECT s.codigo, n.tipo, n.mensaje FROM notificacion n JOIN solicitud s ON s.id = n.solicitud_id
       WHERE s.codigo LIKE 'REC-%' ORDER BY s.codigo`,
    ).all<{ codigo: string; tipo: string; mensaje: string }>();
    expect(results.map((x) => `${x.codigo}:${x.tipo}`)).toEqual([
      "REC-1:recordatorio",
      "REC-2:recordatorio",
      "REC-3:vencida",
    ]);
    expect(n).toBe(3);
    expect(results[0].mensaje).toMatch(/vence hoy/);
    expect(results[1].mensaje).toMatch(/vence mañana/);
    expect(results[2].mensaje).toMatch(/venció el 01\/12/);
    expect(await enviarRecordatorios(DB, hoy)).toBe(0); // idempotente
    expect(await enviarRecordatorios(DB, "2026-12-08")).toBe(0); // feriado
    expect(hoyLima()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
