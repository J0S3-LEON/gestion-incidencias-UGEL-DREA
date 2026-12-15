import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { ROL_LABEL, type Institucion, type Rol, type SolicitudAcceso, type Ugel, type Usuario } from "../lib/tipos";

const ESTADOS = ["PENDIENTE", "APROBADA", "RECHAZADA"] as const;
const NIVELES = ["INICIAL", "PRIMARIA", "SECUNDARIA", "CETPRO", "OTRO"];

function rolesAsignables(rol: Rol): Rol[] {
  if (rol === "ADMIN") return ["DIRECTOR", "ESPECIALISTA", "UGEL", "DREA", "ADMIN"];
  if (rol === "DREA") return ["DIRECTOR", "ESPECIALISTA", "UGEL", "DREA"];
  return ["DIRECTOR", "ESPECIALISTA"];
}

/** Spec 01, HU-01.2 a HU-01.4: bandeja de solicitudes de acceso. */
export function SolicitudesAcceso({ yo }: { yo: Usuario }) {
  const [estado, setEstado] = useState<(typeof ESTADOS)[number]>("PENDIENTE");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<SolicitudAcceso[]>([]);
  const [total, setTotal] = useState(0);
  const [sel, setSel] = useState<SolicitudAcceso | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    const r = await api(`/admin/solicitudes-acceso?estado=${estado}&pagina=${pagina}`);
    const j = await r.json();
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    setCargando(false);
  }, [estado, pagina]);

  useEffect(() => { cargar(); }, [cargar]);

  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <section className="tarjeta">
      <div className="cabecera">
        <h2>Solicitudes de acceso</h2>
        <div className="tabs">
          {ESTADOS.map((e) => (
            <button key={e} className={e === estado ? "activo" : "secundario"} onClick={() => { setEstado(e); setPagina(1); }}>
              {e.charAt(0) + e.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      {cargando ? <p>Cargando…</p> : datos.length === 0 ? <p className="ayuda">No hay solicitudes {estado.toLowerCase()}s.</p> : (
        <div className="tabla-scroll">
          <table>
            <thead><tr><th>Código</th><th>Solicitante</th><th>Cargo</th><th>UGEL</th><th>Institución</th><th>Fecha</th><th></th></tr></thead>
            <tbody>
              {datos.map((s) => (
                <tr key={s.id}>
                  <td>{s.codigo}</td>
                  <td>{s.nombres}<br /><small>{s.email} · DNI {s.dni}</small></td>
                  <td>{ROL_LABEL[s.cargo]}</td>
                  <td>{s.ugel}</td>
                  <td>{s.nombre_institucion ? <>{s.nombre_institucion}<br /><small>{s.codigo_modular}</small></> : "—"}</td>
                  <td>{s.creado_en.slice(0, 10)}</td>
                  <td>{s.estado === "PENDIENTE" ? <button onClick={() => setSel(s)}>Revisar</button> : <small>{s.comentario_revision ?? s.estado}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {paginas > 1 && (
        <div className="paginacion">
          <button className="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span>{pagina} / {paginas}</span>
          <button className="secundario" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
        </div>
      )}
      {sel && <Revisar s={sel} yo={yo} onCerrar={(cambio) => { setSel(null); if (cambio) cargar(); }} />}
    </section>
  );
}

function Revisar({ s, yo, onCerrar }: { s: SolicitudAcceso; yo: Usuario; onCerrar: (cambio: boolean) => void }) {
  const roles = rolesAsignables(yo.rol);
  const [rol, setRol] = useState<Rol>(roles.includes(s.cargo) ? s.cargo : roles[0]);
  const [ugelId, setUgelId] = useState(String(s.ugel_id));
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const [ies, setIes] = useState<Institucion[]>([]);
  const [ieId, setIeId] = useState("");
  const [nivel, setNivel] = useState("PRIMARIA");
  const [distrito, setDistrito] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { fetch("/api/publico/ugel").then((r) => r.json()).then(setUgels); }, []);
  useEffect(() => {
    api(`/catalogos/instituciones?ugel_id=${ugelId}`).then((r) => r.json()).then((lista: Institucion[]) => {
      setIes(lista);
      const coincide = lista.find((i) => i.codigo_modular === s.codigo_modular);
      setIeId(coincide ? String(coincide.id) : "");
    });
  }, [ugelId, s.codigo_modular]);

  const accion = async (tipo: "aprobar" | "rechazar") => {
    setOcupado(true); setError("");
    const body = tipo === "rechazar"
      ? { comentario: motivo }
      : {
          rol,
          ugel_id: Number(ugelId),
          institucion_id: rol === "DIRECTOR" && ieId && ieId !== "nueva" ? Number(ieId) : null,
          nueva_institucion: rol === "DIRECTOR" && ieId === "nueva" ? { nivel, distrito } : null,
        };
    const r = await api(`/admin/solicitudes-acceso/${s.id}/${tipo}`, { method: "POST", body: JSON.stringify(body) });
    setOcupado(false);
    if (r.ok) onCerrar(true);
    else setError((await r.json()).error ?? "No se pudo completar");
  };

  const sinUgel = rol === "ADMIN" || rol === "DREA";

  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Revisar {s.codigo}</h3>
        <p><strong>{s.nombres}</strong> · {s.email} · DNI {s.dni}{s.celular && ` · ${s.celular}`}</p>
        <p>Solicita: <strong>{ROL_LABEL[s.cargo]}</strong> en {s.ugel}</p>
        {s.nombre_institucion && <p>I.E.: {s.nombre_institucion} ({s.codigo_modular})</p>}
        {s.motivo && <p className="ayuda">“{s.motivo}”</p>}
        <hr />
        <div className="grid2">
          <label>Rol a asignar
            <select value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
              {roles.map((r) => <option key={r} value={r}>{ROL_LABEL[r]}</option>)}
            </select>
          </label>
          {!sinUgel && (
            <label>UGEL
              <select value={ugelId} onChange={(e) => setUgelId(e.target.value)} disabled={yo.rol === "UGEL"}>
                {ugels.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
              </select>
            </label>
          )}
          {rol === "DIRECTOR" && (
            <label className="col2">Institución
              <select value={ieId} onChange={(e) => setIeId(e.target.value)}>
                <option value="">Selecciona…</option>
                {ies.map((i) => <option key={i.id} value={i.id}>{i.codigo_modular} · {i.nombre}</option>)}
                {s.codigo_modular && !ies.some((i) => i.codigo_modular === s.codigo_modular) && (
                  <option value="nueva">+ Registrar “{s.nombre_institucion}” ({s.codigo_modular})</option>
                )}
              </select>
            </label>
          )}
          {rol === "DIRECTOR" && ieId === "nueva" && (
            <>
              <label>Nivel<select value={nivel} onChange={(e) => setNivel(e.target.value)}>{NIVELES.map((n) => <option key={n}>{n}</option>)}</select></label>
              <label>Distrito<input value={distrito} onChange={(e) => setDistrito(e.target.value)} /></label>
            </>
          )}
        </div>
        <button disabled={ocupado} onClick={() => accion("aprobar")}>Aprobar</button>
        <hr />
        <label>Motivo de rechazo<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
        <div className="fila">
          <button className="peligro" disabled={ocupado || motivo.trim().length < 5} onClick={() => accion("rechazar")}>Rechazar</button>
          <button className="secundario" onClick={() => onCerrar(false)}>Cancelar</button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
