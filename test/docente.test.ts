import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar, solicitudValida } from "./helpers";
import { validarSolicitudAcceso } from "../worker/lib/validacion";

const DB = (env as unknown as { DB: D1Database }).DB;

beforeAll(async () => {
  await DB.prepare(
    "INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES (300,'0800300','I.E. Docentes','SECUNDARIA','Ayacucho',1)",
  ).run();
});

describe("Rol DOCENTE (ampliación de las specs 01 y 02)", () => {
  it("la solicitud de un docente exige los datos de su institución", () => {
    const r = validarSolicitudAcceso(
      solicitudValida({ cargo: "DOCENTE", codigo_modular: "", nombre_institucion: "" }),
    );
    expect(!r.ok && Object.keys(r.campos).sort()).toEqual([
      "codigo_modular",
      "nombre_institucion",
    ]);
  });

  it("un UGEL aprueba a un docente de su UGEL con una institución existente", async () => {
    const body = solicitudValida({ cargo: "DOCENTE", codigo_modular: "0800300" });
    const { codigo } = (await (
      await llamar("/publico/solicitudes-acceso", { method: "POST", body })
    ).json()) as { codigo: string };
    const s = await DB.prepare("SELECT id FROM solicitud_acceso WHERE codigo = ?1")
      .bind(codigo)
      .first<{ id: number }>();

    // sin institución no se aprueba
    expect(
      (
        await llamar(`/admin/solicitudes-acceso/${s!.id}/aprobar`, {
          method: "POST",
          token: TOKEN.ugel1,
          body: { rol: "DOCENTE", ugel_id: 1 },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await llamar(`/admin/solicitudes-acceso/${s!.id}/aprobar`, {
          method: "POST",
          token: TOKEN.ugel1,
          body: { rol: "DOCENTE", ugel_id: 1, institucion_id: 300 },
        })
      ).status,
    ).toBe(200);
    const u = await DB.prepare(
      "SELECT id, rol, institucion_id FROM usuario WHERE email = ?1",
    )
      .bind(body.email)
      .first<{ id: number; rol: string; institucion_id: number }>();
    expect(u).toMatchObject({ rol: "DOCENTE", institucion_id: 300 });

    // el UGEL lo gestiona: lo pasa a director de la misma institución
    expect(
      (
        await llamar(`/admin/usuarios/${u!.id}`, {
          method: "PATCH",
          token: TOKEN.ugel1,
          body: { rol: "DIRECTOR", ugel_id: 1, institucion_id: 300 },
        })
      ).status,
    ).toBe(200);
  });

  it("un docente no entra al panel, pero sí usa el asistente", async () => {
    await DB.prepare(
      "INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES (300,'uid-doc300','doc300@test.pe','Docente Trescientos','DOCENTE',1,300)",
    ).run();
    const token = "uid-doc300|doc300@test.pe|1";
    expect((await llamar("/admin/usuarios", { token })).status).toBe(403);
    expect((await llamar("/admin/estructura/instituciones", { token })).status).toBe(403);
    const me = (await (await llamar("/me", { token })).json()) as {
      usuario: { rol: string };
    };
    expect(me.usuario.rol).toBe("DOCENTE");
  });
});
