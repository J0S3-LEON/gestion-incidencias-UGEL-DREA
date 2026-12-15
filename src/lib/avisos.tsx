import { sileo, Toaster, type SileoOptions } from "sileo";

/**
 * Avisos del sistema (toasts) con Sileo, en los colores de la DREA:
 * fondo azul institucional (el de la barra lateral) y acentos dorados.
 * Las pantallas usan `avisar` en vez de llamar a la librería directamente.
 */
const AZUL_DREA = "#0e2648"; // = --sidebar, oklch(0.27 0.07 258)

const BASE: Partial<SileoOptions> = {
  fill: AZUL_DREA,
  roundness: 16,
  styles: {
    title: "font-semibold!",
    description: "text-white/75!",
    badge: "bg-white/10!",
    button: "bg-white/10! hover:bg-white/15! text-white!",
  },
};

/** Se monta una sola vez, en la raíz de la app. */
export function Avisos() {
  return (
    <Toaster
      position="top-right"
      offset={{ top: 16, right: 16 }}
      options={BASE}
    />
  );
}

type Extra = Pick<SileoOptions, "duration" | "button">;

export const avisar = {
  exito: (title: string, description?: string, extra?: Extra) =>
    sileo.success({ title, description, ...extra }),
  error: (title: string, description?: string, extra?: Extra) =>
    sileo.error({ title, description, ...extra }),
  aviso: (title: string, description?: string, extra?: Extra) =>
    sileo.warning({ title, description, ...extra }),
  info: (title: string, description?: string, extra?: Extra) =>
    sileo.info({ title, description, ...extra }),
  /** Muestra "cargando" mientras la promesa corre y luego éxito o error. */
  promesa: <T,>(
    promesa: Promise<T>,
    textos: {
      cargando: string;
      exito: (dato: T) => { title: string; description?: string };
      error: (err: unknown) => { title: string; description?: string };
    },
  ) =>
    sileo.promise(promesa, {
      loading: { title: textos.cargando },
      success: textos.exito,
      error: textos.error,
    }),
};
