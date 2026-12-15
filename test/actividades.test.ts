import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";
import { hoyLima, sumarDias } from "../worker/lib/fechas";

const DB = (env as unknown as { DB: D1Database }).DB;
const T = {
  esp: "uid-esp700|esp700@test.pe|1",
  esp2: "uid-esp701|esp701@test.pe|1",
  espOtraUgel: "uid-esp702|esp702@test.pe|1",
  director: "uid-dir703|dir703@test.pe|1",
  directorOtra: "uid-dir704|dir704@test.pe|1",
  ugel1: TOKEN.ugel1,
  admin: TOKEN.admin,
};
const hoy = hoyLima();
const manana = sumarDias(hoy, 1);

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      `INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES
       (700,'0807000','I.E. Supervisada','PRIMARIA','Ayacucho',1),
       (701,'0807001','I.E. Huanta Supervisada','PRIMARIA','Huanta',2)`,
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (700,'uid-esp700','esp700@test.pe','Especialista Uno','ESPECIALISTA',1,NULL),
       (701,'uid-esp701','esp701@test.pe','Especialista Dos','ESPECIALISTA',1,NULL),
       (702,'uid-esp702','esp702@test.pe','Especialista Huanta','ESPECIALISTA',2,NULL),
       (703,'uid-dir703','dir703@test.pe','Director Supervisado','DIRECTOR',1,700),
       (704,'uid-dir704','dir704@test.pe','Director Huanta','DIRECTOR',2,701)`,
    ),
  ]);
});

const programar = (token: string, over: Record<string, unknown> = {}) =>
  llamar("/actividades", {
    method: "POST",
    token,
    body: {
      tipo: "VISITA",
      titulo: "Visita de monitoreo pedagógico",
      objetivo: "Verificar la planificación curricular",
      fecha_programada: manana,
      institucion_id: 700,
      ...over,
    },
  });
const json = async <X = Record<string, unknown>>(
  r: Response | Promise<Response>,
) => (await (await r).json()) as X;

describe("HU-07.1 Programar", () => {
  it("valida tipo, institución obligatoria, fecha y responsable", async () => {
    const r = await programar(T.esp, {
      titulo: "x",
      institucion_id: null,
      fecha_programada: "2020-01-01",
    });
    expect(r.status).toBe(400);
    const { campos } = await json<{ campos: Record<string, string> }>(r);
    expect(Object.keys(campos).sort()).toEqual([
      "fecha_programada",
      "institucion_id",
      "titulo",
    ]);
    // especialista: solo a su cargo, solo su UGEL
    expect((await programar(T.esp, { responsable_id: 701 })).status).toBe(400);
    expect((await programar(T.esp, { institucion_id: 701 })).status).toBe(403);
    // UGEL asigna a un especialista de otra UGEL: no
    expect((await programar(T.ugel1, { responsable_id: 702 })).status).toBe(
      400,
    );
  });

  it("programa, avisa al responsable asignado y a los directores", async () => {
    const r = await programar(T.ugel1, { responsable_id: 700 });
    expect(r.status).toBe(201);
    const { id } = await json<{ id: number }>(r);
    const avisos = await DB.prepare(
      "SELECT usuario_id FROM notificacion WHERE enlace = ? ORDER BY usuario_id",
    )
      .bind(`#actividades/${id}`)
      .all<{ usuario_id: number }>();
    expect(avisos.results.map((x) => x.usuario_id)).toEqual([700, 703]);
    const fila = await DB.prepare(
      "SELECT ugel_id, creado_por, estado FROM actividad WHERE id = ?",
    )
      .bind(id)
      .first();
    expect(fila).toEqual({ ugel_id: 1, creado_por: 2, estado: "PROGRAMADA" });
  });

  it("capacitación sin institución: UGEL del usuario; DREA puede hacerla regional", async () => {
    const a = await json<{ id: number }>(
      programar(T.esp, {
        tipo: "CAPACITACION",
        titulo: "Taller de evaluación formativa",
        institucion_id: null,
      }),
    );
    expect(
      await DB.prepare(
        "SELECT ugel_id, institucion_id FROM actividad WHERE id = ?",
      )
        .bind(a.id)
        .first(),
    ).toEqual({ ugel_id: 1, institucion_id: null });
    const b = await json<{ id: number }>(
      programar(T.admin, {
        tipo: "REUNION",
        titulo: "Reunión regional de directores UGEL",
        institucion_id: null,
      }),
    );
    expect(
      (await DB.prepare("SELECT ugel_id FROM actividad WHERE id = ?")
        .bind(b.id)
        .first())!.ugel_id,
    ).toBeNull();
  });
});

describe("HU-07.2 Agenda y visibilidad", () => {
  it("cada rol ve solo su alcance; el calendario filtra por rango", async () => {
    const { id } = await json<{ id: number }>(programar(T.esp));
    expect(
      (await llamar(`/actividades/${id}`, { token: T.director })).status,
    ).toBe(200);
    expect(
      (await llamar(`/actividades/${id}`, { token: T.directorOtra })).status,
    ).toBe(404);
    expect(
      (await llamar(`/actividades/${id}`, { token: T.espOtraUgel })).status,
    ).toBe(404);
    const d = await json<{ puede_gestionar: boolean }>(
      llamar(`/actividades/${id}`, { token: T.director }),
    );
    expect(d.puede_gestionar).toBe(false);
    expect(
      (
        await json<{ puede_gestionar: boolean }>(
          llamar(`/actividades/${id}`, { token: T.ugel1 }),
        )
      ).puede_gestionar,
    ).toBe(true);

    const cal = await json<{
      datos: { id: number; fecha_programada: string }[];
    }>(
      llamar(`/actividades?desde=${manana}&hasta=${manana}`, { token: T.esp }),
    );
    expect(cal.datos.some((x) => x.id === id)).toBe(true);
    expect(cal.datos.every((x) => x.fecha_programada === manana)).toBe(true);
    const otros = await json<{ datos: unknown[] }>(
      llamar(`/actividades?desde=${manana}&hasta=${manana}`, {
        token: T.directorOtra,
      }),
    );
    expect(otros.datos).toHaveLength(0);
  });

  it("pendientes de registro: programadas con fecha pasada", async () => {
    await DB.prepare(
      `INSERT INTO actividad (tipo, titulo, institucion_id, ugel_id, responsable_id, fecha_programada)
       VALUES ('VISITA','Visita atrasada de prueba',700,1,700,'2025-03-03')`,
    ).run();
    const r = await json<{ datos: { titulo: string }[] }>(
      llamar("/actividades?estado=PENDIENTE_REGISTRO", { token: T.esp }),
    );
    expect(r.datos.map((x) => x.titulo)).toContain("Visita atrasada de prueba");
  });
});

describe("HU-07.3 a HU-07.5 Ejecutar, compromisos, reprogramar y cancelar", () => {
  it("ejecuta con resultados y compromisos; luego solo se gestionan compromisos", async () => {
    const { id } = await json<{ id: number }>(programar(T.esp));
    expect(
      (
        await llamar(`/actividades/${id}/ejecutar`, {
          method: "POST",
          token: T.esp2,
          body: {},
        })
      ).status,
    ).toBe(403);
    const malo = await llamar(`/actividades/${id}/ejecutar`, {
      method: "POST",
      token: T.esp,
      body: {
        fecha_ejecucion: sumarDias(hoy, 5),
        resultados: "corto",
        compromisos: [{ descripcion: "x" }],
      },
    });
    expect(malo.status).toBe(400);
    expect(
      Object.keys((await json<{ campos: object }>(malo)).campos).sort(),
    ).toEqual(["compromisos", "fecha_ejecucion", "resultados"]);
    const ok = await llamar(`/actividades/${id}/ejecutar`, {
      method: "POST",
      token: T.esp,
      body: {
        fecha_ejecucion: hoy,
        resultados:
          "Se revisaron las unidades de aprendizaje de 1.º a 6.º grado.",
        participantes: 12,
        compromisos: [
          {
            descripcion: "Actualizar la programación anual",
            responsable: "Subdirección",
            fecha_limite: "2027-03-31",
          },
          { descripcion: "Reunión colegiada mensual" },
        ],
      },
    });
    expect(ok.status).toBe(200);
    expect(
      (
        await llamar(`/actividades/${id}/ejecutar`, {
          method: "POST",
          token: T.esp,
          body: { fecha_ejecucion: hoy, resultados: "Otra vez intentando" },
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await llamar(`/actividades/${id}`, {
          method: "PATCH",
          token: T.esp,
          body: { titulo: "Cambio no permitido" },
        })
      ).status,
    ).toBe(409);

    const d = await json<{
      estado: string;
      participantes: number;
      compromisos: {
        id: number;
        responsable: string | null;
        cumplido: number;
      }[];
      compromisos_total: number;
    }>(llamar(`/actividades/${id}`, { token: T.director }));
    expect(d.estado).toBe("EJECUTADA");
    expect(d.participantes).toBe(12);
    expect(d.compromisos.map((x) => x.responsable)).toEqual([
      "Subdirección",
      null,
    ]);

    const add = await llamar(`/actividades/${id}/compromisos`, {
      method: "POST",
      token: T.esp,
      body: { descripcion: "Enviar acta firmada" },
    });
    expect(add.status).toBe(201);
    const c1 = d.compromisos[0].id;
    expect(
      (
        await llamar(`/actividades/${id}/compromisos/${c1}`, {
          method: "PATCH",
          token: T.director,
          body: { cumplido: true },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await llamar(`/actividades/${id}/compromisos/${c1}`, {
          method: "PATCH",
          token: T.esp,
          body: { cumplido: true },
        })
      ).status,
    ).toBe(200);
    const fin = await json<{
      compromisos_total: number;
      compromisos_cumplidos: number;
    }>(llamar(`/actividades/${id}`, { token: T.esp }));
    expect([fin.compromisos_cumplidos, fin.compromisos_total]).toEqual([1, 3]);
    expect(
      (
        await llamar(`/actividades/${id}/compromisos/99999`, {
          method: "PATCH",
          token: T.esp,
          body: { cumplido: true },
        })
      ).status,
    ).toBe(404);
  });

  it("reprograma (avisa a directores) y cancela con motivo", async () => {
    const { id } = await json<{ id: number }>(programar(T.esp));
    const nueva = sumarDias(hoy, 7);
    expect(
      (
        await llamar(`/actividades/${id}`, {
          method: "PATCH",
          token: T.esp,
          body: { fecha_programada: nueva },
        })
      ).status,
    ).toBe(200);
    const aviso = await DB.prepare(
      "SELECT mensaje FROM notificacion WHERE enlace = ? AND usuario_id = 703 ORDER BY id DESC",
    )
      .bind(`#actividades/${id}`)
      .first<{ mensaje: string }>();
    expect(aviso!.mensaje).toMatch(/reprogramó/);
    expect(
      (
        await llamar(`/actividades/${id}/cancelar`, {
          method: "POST",
          token: T.esp,
          body: {},
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await llamar(`/actividades/${id}/cancelar`, {
          method: "POST",
          token: T.esp,
          body: { motivo: "Paro regional docente" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await llamar(`/actividades/${id}/compromisos`, {
          method: "POST",
          token: T.esp,
          body: { descripcion: "No debería" },
        })
      ).status,
    ).toBe(409);
    const audit = await DB.prepare(
      "SELECT accion FROM auditoria WHERE entidad = 'actividad' AND entidad_id = ? ORDER BY id",
    )
      .bind(id)
      .all<{ accion: string }>();
    expect(audit.results.map((x) => x.accion)).toEqual([
      "programar",
      "reprogramar",
      "cancelar",
    ]);
  });

  it("director y docente no programan", async () => {
    expect((await programar(T.director)).status).toBe(403);
  });
});
