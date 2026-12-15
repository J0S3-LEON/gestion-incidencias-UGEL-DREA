import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar, solicitudValida } from "./helpers";

const DB = (env as unknown as { DB: D1Database }).DB;
const post = (path: string, body: unknown, token = TOKEN.admin) =>
  llamar(path, { method: "POST", token, body });

async function crear(over: Record<string, unknown> = {}) {
  const body = solicitudValida({
    cargo: "ESPECIALISTA",
    codigo_modular: "",
    nombre_institucion: "",
    ...over,
  });
  const r = await llamar("/publico/solicitudes-acceso", {
    method: "POST",
    body,
  });
  const { codigo } = (await r.json()) as { codigo: string };
  const f = await DB.prepare(
    "SELECT id FROM solicitud_acceso WHERE codigo = ?1",
  )
    .bind(codigo)
    .first<{ id: number }>();
  return { id: f!.id, email: body.email as string };
}
const estado = async (id: number) =>
  (
    await DB.prepare("SELECT estado FROM solicitud_acceso WHERE id = ?1")
      .bind(id)
      .first<{ estado: string }>()
  )?.estado;

describe("HU-01.6 Anular", () => {
  it("anula una pendiente con motivo y la deja reactivable", async () => {
    const { id } = await crear();
    expect(
      (await post(`/admin/solicitudes-acceso/${id}/anular`, {})).status,
    ).toBe(400);
    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/anular`, {
          motivo: "Solicitud de prueba",
        })
      ).status,
    ).toBe(200);
    expect(await estado(id)).toBe("ANULADA");
    // ya no se puede aprobar
    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/aprobar`, {
          rol: "ESPECIALISTA",
          ugel_id: 1,
        })
      ).status,
    ).toBe(409);
  });
});

describe("HU-01.7 Reactivar un rechazo por error", () => {
  it("vuelve a PENDIENTE y luego se puede aprobar", async () => {
    const { id } = await crear();
    await post(`/admin/solicitudes-acceso/${id}/rechazar`, {
      comentario: "DNI no verificado",
    });
    expect(await estado(id)).toBe("RECHAZADA");

    expect(
      (await post(`/admin/solicitudes-acceso/${id}/reabrir`, {})).status,
    ).toBe(400); // motivo obligatorio
    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/reabrir`, {
          motivo: "Error de verificación, DNI correcto",
        })
      ).status,
    ).toBe(200);
    expect(await estado(id)).toBe("PENDIENTE");
    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/aprobar`, {
          rol: "ESPECIALISTA",
          ugel_id: 1,
        })
      ).status,
    ).toBe(200);
  });

  it("409 si ese correo ya tiene otra solicitud pendiente", async () => {
    const a = await crear();
    await post(`/admin/solicitudes-acceso/${a.id}/rechazar`, {
      comentario: "Rechazo de prueba",
    });
    await crear({ email: a.email }); // nueva solicitud pendiente con el mismo correo
    expect(
      (
        await post(`/admin/solicitudes-acceso/${a.id}/reabrir`, {
          motivo: "Reabrir duplicado",
        })
      ).status,
    ).toBe(409);
  });

  it("409 si ya está pendiente", async () => {
    const { id } = await crear();
    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/reabrir`, {
          motivo: "Sin sentido",
        })
      ).status,
    ).toBe(409);
  });
});

describe("HU-01.8 Revertir aprobación", () => {
  it("desactiva al usuario, vuelve a PENDIENTE y al reaprobar reactiva el mismo usuario", async () => {
    const { id, email } = await crear();
    await post(`/admin/solicitudes-acceso/${id}/aprobar`, {
      rol: "ESPECIALISTA",
      ugel_id: 1,
    });
    const u1 = await DB.prepare(
      "SELECT id, activo FROM usuario WHERE email = ?1",
    )
      .bind(email)
      .first<{ id: number; activo: number }>();
    expect(u1?.activo).toBe(1);

    expect(
      (
        await post(`/admin/solicitudes-acceso/${id}/reabrir`, {
          motivo: "Aprobado por error",
        })
      ).status,
    ).toBe(200);
    expect(await estado(id)).toBe("PENDIENTE");
    const u2 = await DB.prepare(
      "SELECT id, activo FROM usuario WHERE email = ?1",
    )
      .bind(email)
      .first<{ id: number; activo: number }>();
    expect(u2).toEqual({ id: u1!.id, activo: 0 });

    expect(
      (await post(`/admin/solicitudes-acceso/${id}/aprobar`, { rol: "DREA" }))
        .status,
    ).toBe(200);
    const u3 = await DB.prepare(
      "SELECT id, activo, rol, ugel_id FROM usuario WHERE email = ?1",
    )
      .bind(email)
      .first();
    expect(u3).toEqual({ id: u1!.id, activo: 1, rol: "DREA", ugel_id: null });
  });
});

describe("HU-01.9 Historial y HU-01.10 Exportar", () => {
  it("el historial muestra cada acción con su motivo, en orden", async () => {
    const { id } = await crear();
    await post(`/admin/solicitudes-acceso/${id}/rechazar`, {
      comentario: "Primer rechazo",
    });
    await post(`/admin/solicitudes-acceso/${id}/reabrir`, {
      motivo: "Error de verificación",
    });
    const r = await llamar(`/admin/solicitudes-acceso/${id}/historial`, {
      token: TOKEN.admin,
    });
    const h = (await r.json()) as {
      accion: string;
      detalle: { motivo?: string } | null;
    }[];
    expect(h.map((e) => e.accion)).toEqual(["CREAR", "RECHAZAR", "REACTIVAR"]);
    expect(h[2].detalle?.motivo).toBe("Error de verificación");
  });

  it("exportar respeta el alcance UGEL", async () => {
    await crear({ ugel_id: 2 });
    const r = await llamar("/admin/solicitudes-acceso/exportar?estado=TODOS", {
      token: TOKEN.ugel1,
    });
    const filas = (await r.json()) as { ugel_id: number }[];
    expect(filas.every((f) => f.ugel_id === 1)).toBe(true);
    const todo = (await (
      await llamar("/admin/solicitudes-acceso/exportar?estado=TODOS", {
        token: TOKEN.admin,
      })
    ).json()) as unknown[];
    expect(todo.length).toBeGreaterThan(filas.length);
  });
});
