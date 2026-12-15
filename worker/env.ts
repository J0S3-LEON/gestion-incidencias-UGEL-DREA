export interface Env {
  DB: D1Database;
  EVIDENCIAS: R2Bucket;
  CACHE: KVNamespace;
  AI: Ai;
  RL_PUBLICO: RateLimit;
  FIREBASE_PROJECT_ID: string;
  AI_MODEL: string;
}

export type Rol =
  | "ADMIN"
  | "DREA"
  | "UGEL"
  | "ESPECIALISTA"
  | "DIRECTOR"
  | "DOCENTE";

export const ROLES: Rol[] = [
  "ADMIN",
  "DREA",
  "UGEL",
  "ESPECIALISTA",
  "DIRECTOR",
  "DOCENTE",
];

export interface Usuario {
  id: number;
  firebase_uid: string;
  email: string;
  nombres: string;
  rol: Rol;
  ugel_id: number | null;
  institucion_id: number | null;
  activo: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { uid: string; email: string; usuario: Usuario | null };
};
