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
import { adminServicios } from "./routes/admin-servicios";
import { solicitudes } from "./routes/solicitudes";
import { notificaciones } from "./routes/notificaciones";
import { actividades } from "./routes/actividades";
import { evidencias } from "./routes/evidencias";
import { reportes } from "./routes/reportes";
import { asistente } from "./routes/asistente";
import { enviarRecordatorios } from "./lib/notificaciones";
import { hoyLima } from "./lib/fechas";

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
privado.get("/me", async (c) => {
  const u = c.get("usuario");
  // Nombres de la UGEL y la institución para la pantalla de inicio.
  const ubicacion = u
    ? await c.env.DB.prepare(
        `SELECT (SELECT nombre FROM ugel WHERE id = ?1) AS ugel,
                (SELECT nombre FROM institucion WHERE id = ?2) AS institucion`,
      )
        .bind(u.ugel_id, u.institucion_id)
        .first<{ ugel: string | null; institucion: string | null }>()
    : null;
  return c.json({
    uid: c.get("uid"),
    email: c.get("email"),
    usuario: u ? { ...u, ...ubicacion } : null,
  });
});
privado.route("/chat", chat);
privado.route("/catalogos", catalogos);
privado.route("/admin/solicitudes-acceso", adminAcceso);
privado.route("/admin/usuarios", adminUsuarios);
privado.route("/admin/estructura", adminEstructura);
privado.route("/admin/servicios", adminServicios);
privado.route("/solicitudes", solicitudes);
privado.route("/notificaciones", notificaciones);
privado.route("/actividades", actividades);
privado.route("/evidencias", evidencias);
privado.route("/reportes", reportes);
privado.route("/asistente", asistente);
app.route("/", privado);

app.onError((err, c) => {
  if (err instanceof HTTPException)
    return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Error interno" }, 500);
});

export default {
  fetch: app.fetch,
  // Recordatorios de plazo, cada día hábil a las 8:00 de Lima (spec 06, HU-06.5).
  async scheduled(_evento, env, ctx) {
    ctx.waitUntil(
      enviarRecordatorios(env.DB, hoyLima()).then((n) =>
        console.log(`Recordatorios de plazo enviados: ${n}`),
      ),
    );
  },
} satisfies ExportedHandler<AppEnv["Bindings"]>;
