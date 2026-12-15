import { useEffect, useState } from "react";
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from "firebase/auth";
import { auth } from "./lib/firebase";
import { api } from "./lib/api";
import { ROL_LABEL, type Me } from "./lib/tipos";
import { Login } from "./components/Login";
import { Chat } from "./components/Chat";
import { SolicitudesAcceso } from "./components/SolicitudesAcceso";

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    setMe(null);
    if (user) api("/me").then((r) => r.json()).then(setMe).catch(() => setMe(null));
  }, [user]);

  if (user === undefined || (user && !me)) return <p className="cargando">Cargando…</p>;
  if (!user) return <Login />;

  const u = me?.usuario;

  return (
    <div className="app">
      <header className="barra">
        <strong>DREA · Servicios Educativos</strong>
        <span>
          {u ? `${u.nombres} · ${ROL_LABEL[u.rol]}` : user.email}
          <button className="secundario" onClick={() => signOut(auth)}>Salir</button>
        </span>
      </header>
      <main>
        {!u ? <SinAcceso user={user} /> : (
          <>
            {(u.rol === "ADMIN" || u.rol === "DREA" || u.rol === "UGEL") && <SolicitudesAcceso yo={u} />}
            <section className="tarjeta"><p className="ayuda">Próximamente: solicitudes e incidencias, seguimiento, actividades y reportes.</p></section>
          </>
        )}
      </main>
      {u && <Chat />}
    </div>
  );
}

/** Sesión válida en Firebase pero sin usuario en el sistema (spec 01, HU-01.5). */
function SinAcceso({ user }: { user: User }) {
  const [enviado, setEnviado] = useState(false);
  if (!user.emailVerified)
    return (
      <section className="tarjeta">
        <h2>Verifica tu correo</h2>
        <p>Te enviamos un enlace a <strong>{user.email}</strong>. Ábrelo y luego vuelve a cargar esta página.</p>
        <div className="fila">
          <button onClick={() => user.reload().then(() => user.getIdToken(true)).then(() => location.reload())}>Ya lo verifiqué</button>
          <button className="secundario" disabled={enviado} onClick={() => sendEmailVerification(user).then(() => setEnviado(true))}>
            {enviado ? "Correo reenviado" : "Reenviar correo"}
          </button>
        </div>
      </section>
    );
  return (
    <section className="tarjeta">
      <h2>Tu cuenta aún no tiene acceso</h2>
      <p>No hay una solicitud aprobada para <strong>{user.email}</strong>. Cierra sesión y usa “Solicitar acceso”, o espera a que revisen tu solicitud.</p>
    </section>
  );
}
