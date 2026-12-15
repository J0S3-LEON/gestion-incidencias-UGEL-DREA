import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireAuth } from "./lib/auth";
import { chat } from "./routes/chat";

const app = new Hono<AppEnv>().basePath("/api");

app.get("/health", async (c) => {
  const db = await c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>().catch(() => null);
  return c.json({ status: "ok", db: db?.ok === 1 });
});

app.use("/*", async (c, next) => (c.req.path === "/api/health" ? next() : requireAuth(c, next)));

app.get("/me", (c) => c.json({ uid: c.get("uid"), email: c.get("email"), usuario: c.get("usuario") }));

app.route("/chat", chat);

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Error interno" }, 500);
});

export default app satisfies ExportedHandler<AppEnv["Bindings"]>;
