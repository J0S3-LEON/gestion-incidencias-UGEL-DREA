import { applyD1Migrations, env } from "cloudflare:test";
import { vi } from "vitest";

// Tokens de prueba con forma "uid|email|verificado". Evita depender de Firebase real.
vi.mock("../worker/lib/firebase-auth", () => ({
  verifyFirebaseToken: async (token: string) => {
    const [uid, email, verificado] = token.split("|");
    if (!uid || !email) throw new Error("token inválido");
    return { uid, email, emailVerified: verificado === "1" };
  },
}));

const e = env as unknown as {
  DB: D1Database;
  TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
};
await applyD1Migrations(e.DB, e.TEST_MIGRATIONS);
await e.DB.batch([
  e.DB.prepare(
    "INSERT OR IGNORE INTO ugel (id, codigo, nombre, provincia) VALUES (1,'UGEL-HUAMANGA','UGEL Huamanga','Huamanga'),(2,'UGEL-HUANTA','UGEL Huanta','Huanta')",
  ),
  e.DB.prepare(
    `INSERT OR IGNORE INTO usuario (id, firebase_uid, email, nombres, rol, ugel_id) VALUES
     (1,'uid-admin','admin@test.pe','Admin Prueba','ADMIN',NULL),
     (2,'uid-ugel1','ugel1@test.pe','Funcionario Huamanga','UGEL',1)`,
  ),
]);
