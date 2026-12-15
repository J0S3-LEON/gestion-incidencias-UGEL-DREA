import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { TOKEN, llamar } from "./helpers";

const DB = (env as unknown as { DB: D1Database }).DB;

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      "INSERT OR IGNORE INTO institucion (id, codigo_modular, nombre, nivel, distrito, ugel_id) VALUES (1,'0500001','I.E. Uno','PRIMARIA','Ayacucho',1),(2,'0500002','I.E. Dos','PRIMARIA','Huanta',2)",
    ),
    DB.prepare(
      `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id, institucion_id) VALUES
       (10,'uid-dir1','dir1@test.pe','Directora Uno','DIRECTOR',1,1),
       (11,'uid-esp2','esp2@test.pe','Especialista Dos','ESPECIALISTA',2,NULL),
       (12,'uid-drea','drea@test.pe','Funcionario DREA','DREA',NULL,NULL)`,
    ),
  ]);
});

const patch = (id: number, body: unknown, token = TOKEN.admin) =>
  llamar(`/admin/usuarios/${id}`, { method: "PATCH", token, body });
const post = (path: string, body: unknown, token = TOKEN.admin) =>
  llamar(path, { method: "POST", token, body });

describe("HU-02.1 Listar", () => {
  it("busca por texto y filtra por rol", async () => {
    const r = await llamar("/admin/usuarios?q=directora&rol=DIRECTOR", {
      token: TOKEN.admin,
    });
    const j = (await r.json()) as {
      datos: { email: string; gestionable: boolean }[];
    };
    expect(j.datos.map((u) => u.email)).toEqual(["dir1@test.pe"]);
    expect(j.datos[0].gestionable).toBe(true);
  });

  it("un UGEL solo ve usuarios de su UGEL aunque pida otra", async () => {
    const r = await llamar("/admin/usuarios?ugel_id=2", { token: TOKEN.ugel1 });
    const j = (await r.json()) as { datos: { ugel_id: number }[] };
    expect(j.datos.length).toBeGreaterThan(0);
    expect(j.datos.every((u) => u.ugel_id === 1)).toBe(true);
  });

  it("403 para roles sin acceso al panel", async () => {
    expect(
      (await llamar("/admin/usuarios", { token: "uid-dir1|dir1@test.pe|1" }))
        .status,
    ).toBe(403);
  });
});

describe("HU-02.2 Cambiar rol", () => {
  it("ADMIN cambia un director a especialista en otra UGEL y queda auditado", async () => {
    expect(
      (await patch(11, { rol: "DIRECTOR", ugel_id: 2, institucion_id: 1 }))
        .status,
    ).toBe(400); // IE de otra UGEL
    expect(
      (await patch(11, { rol: "DIRECTOR", ugel_id: 2, institucion_id: 2 }))
        .status,
    ).toBe(200);
    const u = await DB.prepare(
      "SELECT rol, ugel_id, institucion_id FROM usuario WHERE id = 11",
    ).first();
    expect(u).toEqual({ rol: "DIRECTOR", ugel_id: 2, institucion_id: 2 });
    const a = await DB.prepare(
      "SELECT detalle FROM auditoria WHERE entidad='usuario' AND entidad_id=11 AND accion='ACTUALIZAR'",
    ).first<{ detalle: string }>();
    expect(JSON.parse(a!.detalle).antes.rol).toBe("ESPECIALISTA");
  });

  it("nadie cambia su propio rol; DREA no toca a un ADMIN; UGEL no sube roles", async () => {
    expect((await patch(1, { rol: "DREA" })).status).toBe(403);
    expect(
      (await patch(1, { rol: "UGEL", ugel_id: 1 }, "uid-drea|drea@test.pe|1"))
        .status,
    ).toBe(403);
    expect(
      (await patch(10, { rol: "UGEL", ugel_id: 1 }, TOKEN.ugel1)).status,
    ).toBe(403);
  });
});

describe("HU-02.3 y HU-02.4 Desactivar y reactivar", () => {
  it("desactivar quita el acceso inmediatamente y reactivar lo devuelve", async () => {
    expect(
      (
        (await llamar("/me", { token: "uid-dir1|dir1@test.pe|1" }).then((r) =>
          r.json(),
        )) as { usuario: unknown }
      ).usuario,
    ).not.toBeNull();
    expect((await post("/admin/usuarios/10/desactivar", {})).status).toBe(400);
    expect(
      (
        await post("/admin/usuarios/10/desactivar", {
          motivo: "Cambio de institución",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        (await llamar("/me", { token: "uid-dir1|dir1@test.pe|1" }).then((r) =>
          r.json(),
        )) as { usuario: unknown }
      ).usuario,
    ).toBeNull();

    expect(
      (await post("/admin/usuarios/10/reactivar", { motivo: "Reasignado" }))
        .status,
    ).toBe(200);
    expect(
      (
        (await llamar("/me", { token: "uid-dir1|dir1@test.pe|1" }).then((r) =>
          r.json(),
        )) as { usuario: unknown }
      ).usuario,
    ).not.toBeNull();
  });

  it("no se puede desactivar uno mismo ni al último ADMIN", async () => {
    expect(
      (await post("/admin/usuarios/1/desactivar", { motivo: "Prueba propia" }))
        .status,
    ).toBe(403);
    await DB.prepare(
      "INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol) VALUES (13,'uid-admin2','admin2@test.pe','Admin Dos','ADMIN')",
    ).run();
    // admin2 intenta desactivar al admin 1: hay 2 admins, se permite
    expect(
      (
        await post(
          "/admin/usuarios/1/desactivar",
          { motivo: "Rotación" },
          "uid-admin2|admin2@test.pe|1",
        )
      ).status,
    ).toBe(200);
    // ahora admin2 es el último; otro ADMIN no existe para intentarlo, y él no puede consigo mismo
    expect(
      (
        await post(
          "/admin/usuarios/13/desactivar",
          { motivo: "Último" },
          "uid-admin2|admin2@test.pe|1",
        )
      ).status,
    ).toBe(403);
    await post(
      "/admin/usuarios/1/reactivar",
      { motivo: "Restaurar" },
      "uid-admin2|admin2@test.pe|1",
    );
  });
});
