import { useEffect, useState } from "react";
import type { Ugel } from "../lib/tipos";

const VACIO = {
  nombres: "",
  dni: "",
  email: "",
  celular: "",
  cargo: "DIRECTOR",
  ugel_id: "",
  codigo_modular: "",
  nombre_institucion: "",
  motivo: "",
};

/** Spec 01, HU-01.1: formulario público de solicitud de acceso. */
export function SolicitarAcceso({ onVolver }: { onVolver: () => void }) {
  const [f, setF] = useState(VACIO);
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/publico/ugel")
      .then((r) => r.json())
      .then(setUgels)
      .catch(() => setUgels([]));
  }, []);

  const set =
    (k: keyof typeof VACIO) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    setCampos({});
    try {
      const r = await fetch("/api/publico/solicitudes-acceso", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, ugel_id: Number(f.ugel_id) }),
      });
      const data = await r.json();
      if (r.ok) setCodigo(data.codigo);
      else {
        setError(data.error ?? "No se pudo enviar");
        setCampos(data.campos ?? {});
      }
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  if (codigo)
    return (
      <main className="login">
        <h2>Solicitud enviada</h2>
        <p>
          Tu código de seguimiento es{" "}
          <strong className="codigo">{codigo}</strong>.
        </p>
        <p className="ayuda">
          Un responsable de la DREA o de tu UGEL revisará tus datos. Cuando la
          aprueben, entra con Google o usa “Activar mi cuenta” con el mismo
          correo.
        </p>
        <button onClick={onVolver}>Volver al inicio</button>
      </main>
    );

  const err = (k: string) =>
    campos[k] && <small className="error">{campos[k]}</small>;

  return (
    <main className="login ancho">
      <h2>Solicitar acceso</h2>
      <p className="ayuda">
        Completa tus datos. Tu cuenta se habilitará cuando un responsable la
        apruebe.
      </p>
      <form onSubmit={enviar} className="grid2">
        <label className="col2">
          Nombres y apellidos
          <input value={f.nombres} onChange={set("nombres")} required />
          {err("nombres")}
        </label>
        <label>
          DNI
          <input
            inputMode="numeric"
            maxLength={8}
            value={f.dni}
            onChange={set("dni")}
            required
          />
          {err("dni")}
        </label>
        <label>
          Celular (opcional)
          <input
            inputMode="numeric"
            maxLength={9}
            value={f.celular}
            onChange={set("celular")}
          />
          {err("celular")}
        </label>
        <label className="col2">
          Correo
          <input
            type="email"
            value={f.email}
            onChange={set("email")}
            required
          />
          {err("email")}
        </label>
        <label>
          Cargo
          <select value={f.cargo} onChange={set("cargo")}>
            <option value="DIRECTOR">Director(a) de I.E.</option>
            <option value="ESPECIALISTA">Especialista</option>
            <option value="UGEL">Funcionario UGEL</option>
            <option value="DREA">Funcionario DREA</option>
          </select>
          {err("cargo")}
        </label>
        <label>
          UGEL
          <select value={f.ugel_id} onChange={set("ugel_id")} required>
            <option value="">Selecciona…</option>
            {ugels.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
          {err("ugel_id")}
        </label>
        {f.cargo === "DIRECTOR" && (
          <>
            <label>
              Código modular
              <input
                inputMode="numeric"
                maxLength={7}
                value={f.codigo_modular}
                onChange={set("codigo_modular")}
                required
              />
              {err("codigo_modular")}
            </label>
            <label>
              Institución educativa
              <input
                value={f.nombre_institucion}
                onChange={set("nombre_institucion")}
                required
              />
              {err("nombre_institucion")}
            </label>
          </>
        )}
        <label className="col2">
          Motivo (opcional)
          <textarea
            maxLength={500}
            rows={3}
            value={f.motivo}
            onChange={set("motivo")}
          />
          {err("motivo")}
        </label>
        <button className="col2" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar solicitud"}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      <button className="enlace" onClick={onVolver}>
        ← Volver a ingresar
      </button>
    </main>
  );
}
