import { execSync } from "node:child_process";

/** Deja la base D1 local lista: migraciones, catálogo, datos de ejemplo y cuentas vinculadas a la sesión simulada. */
export default function preparar() {
  const d1 = (args: string) =>
    execSync(`npx wrangler d1 ${args}`, {
      stdio: "pipe",
      env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
    });
  d1("migrations apply drea-db --local");
  d1("execute drea-db --local --file=seed/servicios.sql");
  d1("execute drea-db --local --file=seed/ejemplos.sql");
  d1(
    `execute drea-db --local --command "UPDATE usuario SET firebase_uid = 'cap-' || email"`,
  );
}
