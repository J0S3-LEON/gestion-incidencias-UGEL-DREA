import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireAuth } from "./lib/auth";
import { chat } from "./routes/chat";
import { publico } from "./routes/publico";
import { adminAcceso } from "./routes/admin-acceso";
import { catalogos } from "./routes/catalogos";
import { adminUsuarios } from "./routes/admin-usuarios";
import { adminEstructura } from "./routes/admin-estructura";

const app = new Hono<AppEnv>().basePath("/api");

// ---- Rutas públicas (sin sesión) ----
app.get("/health", async (c) => {
  const db = await c.env.DB.prepare("SELECT 1 AS ok")
    .first<{ ok: number }>()
    .catch(() => null);
  return c.json({ status: "ok", db: db?.ok === 1 });
});
app.route("/publico", publico);

// ---- Todo lo demás exige sesión ----
const privado = new Hono<AppEnv>();
privado.use("/*", requireAuth);
privado.get("/me", (c) =>
  c.json({
    uid: c.get("uid"),
    email: c.get("email"),
    usuario: c.get("usuario"),
  }),
);
privado.route("/chat", chat);
privado.route("/catalogos", catalogos);
privado.route("/admin/solicitudes-acceso", adminAcceso);
privado.route("/admin/usuarios", adminUsuarios);
privado.route("/admin/estructura", adminEstructura);
app.route("/", privado);

app.onError((err, c) => {
  if (err instanceof HTTPException)
    return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Error interno" }, 500);
});

export default app satisfies ExportedHandler<AppEnv["Bindings"]>;
