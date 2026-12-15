import { useState } from "react";
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError("Credenciales incorrectas");
    }
  };

  return (
    <main className="login">
      <h1>DREA Ayacucho</h1>
      <p>Sistema de Gestión y Seguimiento de Servicios Educativos</p>
      <form onSubmit={entrar}>
        <input type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit">Ingresar</button>
      </form>
      <button className="secundario" onClick={() => signInWithPopup(auth, googleProvider).catch(() => setError("No se pudo ingresar con Google"))}>
        Ingresar con Google
      </button>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
