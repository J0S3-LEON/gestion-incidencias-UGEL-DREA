import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar, solicitudValida } from "./helpers";

const DB = (env as unknown as { DB: D1Database }).DB;

async function crear(over: Record<string, unknown> = {}) {
  const body = solicitudValida(over);
  const r = await llamar("/publico/solicitudes-acceso", {
    method: "POST",
    body,
  });
  const j = (await r.json()) as { codigo: string };
  const fila = await DB.prepare(
    "SELECT id FROM solicitud_acceso WHERE codigo = ?1",
  )
    .bind(j.codigo)
    .first<{ id: number }>();
  return {
    r,
    codigo: j.codigo,
    id: fila?.id ?? 0,
    email: body.email as string,
  };
}

describe("HU-01.1 Solicitar acceso (integración)", () => {
  it("lista las UGEL sin sesión", async () => {
    const r = await llamar("/publico/ugel");
    expect(r.status).toBe(200);
    expect(((await r.json()) as unknown[]).length).toBeGreaterThanOrEqual(2);
  });

  it("crea la solicitud y devuelve un código ACC-AAAA-NNNNNN", async () => {
    const { r, codigo } = await crear();
    expect(r.status).toBe(201);
    expect(codigo).toMatch(/^ACC-\d{4}-\d{6}$/);
  });

  it("400 con detalle de campos si los datos son inválidos", async () => {
    const r = await llamar("/publico/solicitudes-acceso", {
      method: "POST",
      body: { dni: "1" },
    });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { campos: object }).campos).toHaveProperty(
      "dni",
    );
  });

  it("409 si ya hay una solicitud pendiente con ese correo", async () => {
    const { email } = await crear();
    const r = await llamar("/publico/solicitudes-acceso", {
      method: "POST",
      body: solicitudValida({ email }),
    });
    expect(r.status).toBe(409);
  });

  it("409 si el correo ya es usuario activo", async () => {
    const r = await llamar("/publico/solicitudes-acceso", {
      method: "POST",
      body: solicitudValida({ email: "ADMIN@test.pe" }),
    });
    expect(r.status).toBe(409);
  });

  it("429 tras 5 envíos por minuto desde la misma IP", async () => {
    const estados: number[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await llamar("/publico/solicitudes-acceso", {
        method: "POST",
        body: { dni: "1" },
        ip: "203.0.113.9",
      });
      estados.push(r.status);
    }
    expect(estados.slice(0, 5).every((s) => s === 400)).toBe(true);
    expect(estados[5]).toBe(429);
  });
});

describe("HU-01.2 a HU-01.4 Revisión (integración)", () => {
  it("401 sin token y 403 para cuentas sin rol en el sistema", async () => {
    expect((await llamar("/admin/solicitudes-acceso")).status).toBe(401);
    expect(
      (await llamar("/admin/solicitudes-acceso", { token: TOKEN.desconocido }))
        .status,
    ).toBe(403);
  });

  it("un UGEL solo ve las solicitudes de su UGEL", async () => {
    await crear({ ugel_id: 1 });
    await crear({ ugel_id: 2 });
    const r = await llamar("/admin/solicitudes-acceso?estado=PENDIENTE", {
      token: TOKEN.ugel1,
    });
    const j = (await r.json()) as { datos: { ugel_id: number }[] };
    expect(j.datos.length).toBeGreaterThan(0);
    expect(j.datos.every((s) => s.ugel_id === 1)).toBe(true);
  });

  it("ADMIN aprueba un DIRECTOR registrando la institución nueva, en una sola transacción", async () => {
    const { id, email } = await crear({
      codigo_modular: "0599999",
      nombre_institucion: "I.E. Nueva",
    });
    const r = await llamar(`/admin/solicitudes-acceso/${id}/aprobar`, {
      method: "POST",
      token: TOKEN.admin,
      body: {
        rol: "DIRECTOR",
        ugel_id: 1,
        nueva_institucion: { nivel: "PRIMARIA", distrito: "Ayacucho" },
      },
    });
    expect(r.status).toBe(200);
    const u = await DB.prepare(
      "SELECT u.rol, u.firebase_uid, i.codigo_modular FROM usuario u JOIN institucion i ON i.id = u.institucion_id WHERE u.email = ?1",
    )
      .bind(email)
      .first<{
        rol: string;
        firebase_uid: string | null;
        codigo_modular: string;
      }>();
    expect(u).toEqual({
      rol: "DIRECTOR",
      firebase_uid: null,
      codigo_modular: "0599999",
    });
    const s = await DB.prepare(
      "SELECT estado, usuario_id FROM solicitud_acceso WHERE id = ?1",
    )
      .bind(id)
      .first<{ estado: string; usuario_id: number }>();
    expect(s?.estado).toBe("APROBADA");
    expect(s?.usuario_id).toBeTruthy();
    const aud = await DB.prepare(
      "SELECT COUNT(*) AS n FROM auditoria WHERE entidad='solicitud_acceso' AND entidad_id=?1 AND accion='APROBAR'",
    )
      .bind(id)
      .first<{ n: number }>();
    expect(aud?.n).toBe(1);
  });

  it("409 al revisar una solicitud que ya fue revisada", async () => {
    const { id } = await crear({
      cargo: "ESPECIALISTA",
      codigo_modular: "",
      nombre_institucion: "",
    });
    const ok = await llamar(`/admin/solicitudes-acceso/${id}/aprobar`, {
      method: "POST",
      token: TOKEN.admin,
      body: { rol: "ESPECIALISTA", ugel_id: 1 },
    });
    expect(ok.status).toBe(200);
    const otra = await llamar(`/admin/solicitudes-acceso/${id}/rechazar`, {
      method: "POST",
      token: TOKEN.admin,
      body: { comentario: "duplicado" },
    });
    expect(otra.status).toBe(409);
  });

  it("un UGEL no puede asignar roles altos ni actuar fuera de su UGEL", async () => {
    const propia = await crear({
      ugel_id: 1,
      cargo: "ESPECIALISTA",
      codigo_modular: "",
      nombre_institucion: "",
    });
    const r1 = await llamar(`/admin/solicitudes-acceso/${propia.id}/aprobar`, {
      method: "POST",
      token: TOKEN.ugel1,
      body: { rol: "DREA" },
    });
    expect(r1.status).toBe(403);
    const ajena = await crear({ ugel_id: 2 });
    const r2 = await llamar(`/admin/solicitudes-acceso/${ajena.id}/rechazar`, {
      method: "POST",
      token: TOKEN.ugel1,
      body: { comentario: "no corresponde" },
    });
    expect(r2.status).toBe(403);
  });

  it("rechazar exige motivo y deja la solicitud RECHAZADA", async () => {
    const { id } = await crear();
    expect(
      (
        await llamar(`/admin/solicitudes-acceso/${id}/rechazar`, {
          method: "POST",
          token: TOKEN.admin,
          body: {},
        })
      ).status,
    ).toBe(400);
    const r = await llamar(`/admin/solicitudes-acceso/${id}/rechazar`, {
      method: "POST",
      token: TOKEN.admin,
      body: { comentario: "Datos no coinciden con el padrón" },
    });
    expect(r.status).toBe(200);
    const s = await DB.prepare(
      "SELECT estado, comentario_revision FROM solicitud_acceso WHERE id=?1",
    )
      .bind(id)
      .first();
    expect(s).toEqual({
      estado: "RECHAZADA",
      comentario_revision: "Datos no coinciden con el padrón",
    });
  });
});

describe("HU-01.5 Activación y vinculación de la cuenta (integración)", () => {
  it("solo vincula la cuenta de Firebase si el correo está verificado", async () => {
    const { id, email } = await crear({
      cargo: "ESPECIALISTA",
      codigo_modular: "",
      nombre_institucion: "",
    });
    await llamar(`/admin/solicitudes-acceso/${id}/aprobar`, {
      method: "POST",
      token: TOKEN.admin,
      body: { rol: "ESPECIALISTA", ugel_id: 1 },
    });

    const sinVerificar = await llamar("/me", {
      token: `uid-intruso|${email}|0`,
    });
    expect(
      ((await sinVerificar.json()) as { usuario: unknown }).usuario,
    ).toBeNull();

    const verificado = await llamar("/me", { token: `uid-real|${email}|1` });
    const j = (await verificado.json()) as {
      usuario: { rol: string; firebase_uid: string };
    };
    expect(j.usuario.rol).toBe("ESPECIALISTA");
    expect(j.usuario.firebase_uid).toBe("uid-real");

    // Una vez vinculada, otra cuenta con el mismo correo ya no puede tomarla.
    const otra = await llamar("/me", { token: `uid-otro|${email}|1` });
    expect(((await otra.json()) as { usuario: unknown }).usuario).toBeNull();
  });
});
