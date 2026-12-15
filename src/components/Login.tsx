import { useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import {
  ArrowLeftIcon,
  BotIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  LandmarkIcon,
  ListChecksIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { auth, googleProvider } from "../lib/firebase";
import { SolicitarAcceso } from "./SolicitarAcceso";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

type Modo = "ingresar" | "activar" | "recuperar" | "solicitar";

const MENSAJES: Record<string, string> = {
  "auth/invalid-credential": "Correo o contraseña incorrectos",
  "auth/email-already-in-use":
    "Ese correo ya tiene cuenta. Usa Ingresar o recupera tu contraseña.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
  "auth/popup-closed-by-user": "Se cerró la ventana de Google",
};
const mensaje = (e: unknown) =>
  MENSAJES[(e as { code?: string }).code ?? ""] ??
  "No se pudo completar la operación";

const VENTAJAS = [
  {
    icono: ListChecksIcon,
    texto: "Registra y sigue solicitudes e incidencias de tu institución.",
  },
  {
    icono: ShieldCheckIcon,
    texto: "Acceso controlado: cada cuenta la aprueba la DREA o tu UGEL.",
  },
  {
    icono: BotIcon,
    texto: "Asistente virtual con IA para resolver dudas al instante.",
  },
];

/** Pantalla dividida: panel institucional a la izquierda y el formulario a la derecha. */
export function PantallaAcceso({
  children,
  ancho = "max-w-sm",
}: {
  children: ReactNode;
  ancho?: string;
}) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[oklch(0.27_0.07_258)] via-[oklch(0.36_0.11_258)] to-[oklch(0.48_0.14_252)] p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[oklch(0.8_0.13_85)] text-[oklch(0.25_0.05_258)]">
            <LandmarkIcon className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="font-semibold">DREA Ayacucho</p>
            <p className="text-sm text-white/70">
              Dirección Regional de Educación
            </p>
          </div>
        </div>
        <div className="relative flex max-w-md flex-col gap-6">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            Gestión y seguimiento de servicios educativos
          </h1>
          <ul className="flex flex-col gap-4">
            {VENTAJAS.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex items-start gap-3 text-white/85">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icono className="size-4" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">
          DREA · UGEL · Instituciones educativas de Ayacucho
        </p>
      </aside>
      <main className="flex items-center justify-center bg-background p-6 md:p-10">
        <div className={`w-full ${ancho}`}>
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <LandmarkIcon className="size-4" />
            </div>
            <span className="font-semibold">DREA Ayacucho</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8"
      />
      <path
        fill="#34A853"
        d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1a6.4 6.4 0 0 1-6-4.4H2.3v2.8A11 11 0 0 0 12 23"
      />
      <path
        fill="#FBBC05"
        d="M6 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.3a11 11 0 0 0 0 9.9z"
      />
      <path
        fill="#EA4335"
        d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.3 7.1L6 9.9a6.4 6.4 0 0 1 6-4.5"
      />
    </svg>
  );
}

export function Login() {
  const [modo, setModo] = useState<Modo>("ingresar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (m: Modo) => {
    setModo(m);
    setError("");
    setAviso("");
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setAviso("");
    setOcupado(true);
    try {
      if (modo === "ingresar")
        await signInWithEmailAndPassword(auth, email, password);
      if (modo === "activar") {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await sendEmailVerification(cred.user);
      }
      if (modo === "recuperar") {
        await sendPasswordResetEmail(auth, email);
        setAviso(
          "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
        );
      }
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setOcupado(false);
    }
  };

  if (modo === "solicitar")
    return <SolicitarAcceso onVolver={() => cambiar("ingresar")} />;

  const textos: Record<
    Exclude<Modo, "solicitar">,
    { titulo: string; sub: string; boton: string }
  > = {
    ingresar: {
      titulo: "Bienvenido",
      sub: "Ingresa con tu cuenta institucional",
      boton: "Ingresar",
    },
    activar: {
      titulo: "Activar cuenta",
      sub: "Si tu solicitud fue aprobada, crea tu contraseña con el mismo correo. Te enviaremos un correo de verificación.",
      boton: "Activar cuenta",
    },
    recuperar: {
      titulo: "Recuperar contraseña",
      sub: "Te enviaremos un enlace para crear una nueva contraseña.",
      boton: "Enviar enlace",
    },
  };
  const t = textos[modo];

  return (
    <PantallaAcceso>
      <form onSubmit={enviar}>
        <FieldGroup>
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">
              {t.titulo}
            </h2>
            <p className="text-sm text-muted-foreground">{t.sub}</p>
          </div>

          {modo === "ingresar" && (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() =>
                  signInWithPopup(auth, googleProvider).catch((e) =>
                    setError(mensaje(e)),
                  )
                }
              >
                <LogoGoogle /> Continuar con Google
              </Button>
              <FieldSeparator>o con tu correo</FieldSeparator>
            </>
          )}

          <Field>
            <FieldLabel htmlFor="email">Correo</FieldLabel>
            <Input
              id="email"
              type="email"
              placeholder="nombre@ejemplo.edu.pe"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          {modo !== "recuperar" && (
            <Field>
              <div className="flex items-center">
                <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                {modo === "ingresar" && (
                  <button
                    type="button"
                    className="ml-auto text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                    onClick={() => cambiar("recuperar")}
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </div>
              <Input
                id="password"
                type="password"
                autoComplete={
                  modo === "activar" ? "new-password" : "current-password"
                }
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          )}

          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {aviso && (
            <Alert>
              <CircleCheckIcon />
              <AlertDescription>{aviso}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" size="lg" disabled={ocupado}>
            {ocupado && <Spinner />}
            {ocupado ? "Procesando…" : t.boton}
          </Button>

          {modo === "ingresar" ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
              <p className="font-medium">¿Aún no tienes cuenta?</p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => cambiar("solicitar")}
              >
                Solicitar acceso
              </Button>
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                onClick={() => cambiar("activar")}
              >
                Ya fui aprobado: activar mi cuenta
              </button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => cambiar("ingresar")}
            >
              <ArrowLeftIcon /> Volver a ingresar
            </Button>
          )}
        </FieldGroup>
      </form>
    </PantallaAcceso>
  );
}
