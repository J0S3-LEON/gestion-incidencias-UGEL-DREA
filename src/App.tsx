import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "./lib/firebase";
import { api } from "./lib/api";
import { Login } from "./components/Login";
import { Chat } from "./components/Chat";

type Me = { email: string; usuario: { nombres: string; rol: string } | null };

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (user) api("/me").then((r) => r.json()).then(setMe).catch(() => setMe(null));
  }, [user]);

  if (user === undefined) return <p className="cargando">Cargando…</p>;
  if (!user) return <Login />;

  return (
    <div className="app">
      <header className="barra">
        <strong>DREA · Servicios Educativos</strong>
        <span>
          {me?.usuario ? `${me.usuario.nombres} (${me.usuario.rol})` : user.email}
          <button onClick={() => signOut(auth)}>Salir</button>
        </span>
      </header>
      <main>
        {me && !me.usuario && <p>Tu cuenta aún no está registrada en el sistema. Contacta al administrador.</p>}
        <p>Panel en construcción: solicitudes, seguimiento, actividades y reportes.</p>
      </main>
      <Chat />
    </div>
  );
}
