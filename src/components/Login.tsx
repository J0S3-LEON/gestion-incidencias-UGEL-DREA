import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import { SolicitarAcceso } from "./SolicitarAcceso";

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

  const titulos: Record<Exclude<Modo, "solicitar">, string> = {
    ingresar: "Ingresar",
    activar: "Activar cuenta",
    recuperar: "Recuperar contraseña",
  };

  return (
    <main className="login">
      <h1>DREA Ayacucho</h1>
      <p className="sub">
        Sistema de Gestión y Seguimiento de Servicios Educativos
      </p>
      <h2>{titulos[modo]}</h2>
      {modo === "activar" && (
        <p className="ayuda">
          Si tu solicitud de acceso fue aprobada, crea aquí tu contraseña con el
          mismo correo. Te enviaremos un correo de verificación.
        </p>
      )}
      <form onSubmit={enviar}>
        <input
          type="email"
          placeholder="Correo"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {modo !== "recuperar" && (
          <input
            type="password"
            placeholder="Contraseña"
            autoComplete={
              modo === "activar" ? "new-password" : "current-password"
            }
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}
        <button type="submit" disabled={ocupado}>
          {ocupado ? "Procesando…" : titulos[modo]}
        </button>
      </form>

      {modo === "ingresar" && (
        <>
          <button
            className="secundario"
            onClick={() =>
              signInWithPopup(auth, googleProvider).catch((e) =>
                setError(mensaje(e)),
              )
            }
          >
            Ingresar con Google
          </button>
          <button className="enlace" onClick={() => cambiar("recuperar")}>
            ¿Olvidaste tu contraseña?
          </button>
        </>
      )}
      {error && <p className="error">{error}</p>}
      {aviso && <p className="ok">{aviso}</p>}

      <hr />
      {modo === "ingresar" ? (
        <div className="acciones-login">
          <span>¿No tienes cuenta?</span>
          <button className="secundario" onClick={() => cambiar("solicitar")}>
            Solicitar acceso
          </button>
          <button className="enlace" onClick={() => cambiar("activar")}>
            Ya fui aprobado: activar mi cuenta
          </button>
        </div>
      ) : (
        <button className="enlace" onClick={() => cambiar("ingresar")}>
          ← Volver a ingresar
        </button>
      )}
    </main>
  );
}
