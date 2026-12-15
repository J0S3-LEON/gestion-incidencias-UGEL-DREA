import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Rol, Usuario } from "../env";
import { verifyFirebaseToken } from "./firebase-auth";

/** Exige un ID token de Firebase válido y carga el usuario del sistema desde D1. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HTTPException(401, { message: "Falta token" });
  let emailVerified = false;
  try {
    const claims = await verifyFirebaseToken(token, c.env.FIREBASE_PROJECT_ID);
    c.set("uid", claims.uid);
    c.set("email", claims.email);
    emailVerified = claims.emailVerified;
  } catch {
    throw new HTTPException(401, { message: "Token inválido" });
  }
  const db = c.env.DB;
  let usuario = await db
    .prepare("SELECT * FROM usuario WHERE firebase_uid = ?1 AND activo = 1")
    .bind(c.get("uid"))
    .first<Usuario>();
  // Primer ingreso: el usuario fue aprobado por correo; se vincula su cuenta de Firebase.
  // Solo con correo verificado, para que nadie ocupe el perfil de otro registrando su correo (spec 01, HU-01.5).
  if (!usuario && c.get("email") && emailVerified) {
    usuario = await db
      .prepare(
        "UPDATE usuario SET firebase_uid = ?1 WHERE lower(email) = lower(?2) AND firebase_uid IS NULL AND activo = 1 RETURNING *",
      )
      .bind(c.get("uid"), c.get("email"))
      .first<Usuario>();
  }
  c.set("usuario", usuario ?? null);
  await next();
});

/** Restringe la ruta a ciertos roles (usar después de requireAuth). */
export const requireRol = (...roles: Rol[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const u = c.get("usuario");
    if (!u)
      throw new HTTPException(403, {
        message: "Usuario no registrado en el sistema",
      });
    if (!roles.includes(u.rol))
      throw new HTTPException(403, { message: "Sin permiso" });
    await next();
  });
