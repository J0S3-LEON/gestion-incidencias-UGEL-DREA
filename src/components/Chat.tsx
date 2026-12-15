import { useState } from "react";
import { api } from "../lib/api";

type Msg = { role: "user" | "assistant"; content: string };

/** Asistente IA flotante. Lee la respuesta en streaming (SSE de Workers AI). */
export function Chat() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim() || cargando) return;
    const nuevos: Msg[] = [...mensajes, { role: "user", content: texto }];
    setMensajes([...nuevos, { role: "assistant", content: "" }]);
    setTexto("");
    setCargando(true);
    try {
      const res = await api("/chat", {
        method: "POST",
        body: JSON.stringify({ messages: nuevos }),
      });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let respuesta = "";
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lineas = buffer.split("\n");
        buffer = lineas.pop() ?? "";
        for (const l of lineas) {
          const data = l.replace(/^data: /, "").trim();
          if (!data || data === "[DONE]") continue;
          try {
            respuesta += JSON.parse(data).response ?? "";
            setMensajes([...nuevos, { role: "assistant", content: respuesta }]);
          } catch {
            /* fragmento incompleto */
          }
        }
      }
    } catch {
      setMensajes([
        ...nuevos,
        {
          role: "assistant",
          content: "No pude responder ahora. Intenta de nuevo.",
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  if (!abierto)
    return (
      <button className="chat-fab" onClick={() => setAbierto(true)}>
        Asistente
      </button>
    );

  return (
    <aside className="chat">
      <header>
        Asistente DREA <button onClick={() => setAbierto(false)}>×</button>
      </header>
      <div className="chat-mensajes">
        {mensajes.map((m, i) => (
          <p key={i} className={m.role}>
            {m.content || "…"}
          </p>
        ))}
      </div>
      <form onSubmit={enviar}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribe tu consulta"
        />
        <button disabled={cargando}>Enviar</button>
      </form>
    </aside>
  );
}
