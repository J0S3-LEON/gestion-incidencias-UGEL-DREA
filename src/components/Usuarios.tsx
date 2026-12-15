import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import {
  ROL_LABEL,
  rolesAsignables,
  type Institucion,
  type Rol,
  type Ugel,
  type Usuario,
  type UsuarioAdmin,
} from "../lib/tipos";
import { BotonesExportar } from "./BotonesExportar";

const ROLES: Rol[] = ["ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR"];

const COLUMNAS: Columna<UsuarioAdmin>[] = [
  { titulo: "Nombres", valor: (u) => u.nombres, ancho: 30 },
  { titulo: "Correo", valor: (u) => u.email, ancho: 30 },
  { titulo: "Rol", valor: (u) => ROL_LABEL[u.rol], ancho: 18 },
  { titulo: "UGEL", valor: (u) => u.ugel, ancho: 22 },
  { titulo: "Institución", valor: (u) => u.institucion, ancho: 28 },
  { titulo: "Cód. modular", valor: (u) => u.codigo_modular, ancho: 12 },
  {
    titulo: "Estado",
    valor: (u) => (u.activo ? "Activo" : "Inactivo"),
    ancho: 10,
  },
  {
    titulo: "Cuenta vinculada",
    valor: (u) => (u.vinculado ? "Sí" : "No"),
    ancho: 10,
  },
  { titulo: "Creado", valor: (u) => u.creado_en, ancho: 18 },
];

/** Spec 02: gestión de usuarios y roles. */
export function Usuarios({ yo }: { yo: Usuario }) {
  const [q, setQ] = useState("");
  const [rol, setRol] = useState("");
  const [ugelId, setUgelId] = useState("");
  const [activo, setActivo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<UsuarioAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const [editar, setEditar] = useState<UsuarioAdmin | null>(null);
  const [estado, setEstado] = useState<UsuarioAdmin | null>(null);

  const query = () =>
    new URLSearchParams({ q, rol, ugel_id: ugelId, activo }).toString();

  const cargar = useCallback(async () => {
    const j = await api(`/admin/usuarios?${query()}&pagina=${pagina}`).then(
      (r) => r.json(),
    );
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, rol, ugelId, activo, pagina]);

  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);
  useEffect(() => {
    fetch("/api/publico/ugel")
      .then((r) => r.json())
      .then(setUgels);
  }, []);

  const filtro =
    (set: (v: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      set(e.target.value);
      setPagina(1);
    };
  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <section className="tarjeta">
      <div className="cabecera">
        <h2>
          Usuarios <small className="ayuda">({total})</small>
        </h2>
        <BotonesExportar
          nombre="usuarios"
          titulo="Usuarios del sistema"
          columnas={COLUMNAS}
          obtener={() =>
            api(`/admin/usuarios/exportar?${query()}`).then((r) => r.json())
          }
        />
      </div>
      <div className="filtros">
        <input
          placeholder="Buscar por nombre o correo"
          value={q}
          onChange={filtro(setQ)}
        />
        <select value={rol} onChange={filtro(setRol)}>
          <option value="">Todos los roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROL_LABEL[r]}
            </option>
          ))}
        </select>
        {yo.rol !== "UGEL" && (
          <select value={ugelId} onChange={filtro(setUgelId)}>
            <option value="">Todas las UGEL</option>
            {ugels.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        )}
        <select value={activo} onChange={filtro(setActivo)}>
          <option value="">Activos e inactivos</option>
          <option value="1">Solo activos</option>
          <option value="0">Solo inactivos</option>
        </select>
      </div>
      <div className="tabla-scroll">
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>UGEL / Institución</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {datos.map((u) => (
              <tr key={u.id} className={u.activo ? "" : "inactivo"}>
                <td>
                  {u.nombres}
                  <br />
                  <small>
                    {u.email}
                    {!u.vinculado && " · aún no ingresa"}
                  </small>
                </td>
                <td>{ROL_LABEL[u.rol]}</td>
                <td>
                  {u.ugel ?? "Regional"}
                  {u.institucion && (
                    <>
                      <br />
                      <small>{u.institucion}</small>
                    </>
                  )}
                </td>
                <td>
                  <span
                    className={`estado ${u.activo ? "aprobada" : "anulada"}`}
                  >
                    {u.activo ? "Activo" : "Inactivo"}
                  </span>
                </td>
                <td>
                  {u.gestionable ? (
                    <div className="fila">
                      <button
                        className="secundario"
                        onClick={() => setEditar(u)}
                      >
                        Editar
                      </button>
                      <button
                        className={u.activo ? "peligro" : ""}
                        onClick={() => setEstado(u)}
                      >
                        {u.activo ? "Desactivar" : "Reactivar"}
                      </button>
                    </div>
                  ) : (
                    <small>{u.id === yo.id ? "Tu cuenta" : "—"}</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {paginas > 1 && (
        <div className="paginacion">
          <button
            className="secundario"
            disabled={pagina <= 1}
            onClick={() => setPagina(pagina - 1)}
          >
            Anterior
          </button>
          <span>
            {pagina} / {paginas}
          </span>
          <button
            className="secundario"
            disabled={pagina >= paginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
      {editar && (
        <Editar
          u={editar}
          yo={yo}
          ugels={ugels}
          onCerrar={(c) => {
            setEditar(null);
            if (c) cargar();
          }}
        />
      )}
      {estado && (
        <CambiarEstado
          u={estado}
          onCerrar={(c) => {
            setEstado(null);
            if (c) cargar();
          }}
        />
      )}
    </section>
  );
}

function Editar({
  u,
  yo,
  ugels,
  onCerrar,
}: {
  u: UsuarioAdmin;
  yo: Usuario;
  ugels: Ugel[];
  onCerrar: (c: boolean) => void;
}) {
  const roles = rolesAsignables(yo.rol);
  const [rol, setRol] = useState<Rol>(roles.includes(u.rol) ? u.rol : roles[0]);
  const [ugelId, setUgelId] = useState(
    String(u.ugel_id ?? yo.ugel_id ?? ugels[0]?.id ?? ""),
  );
  const [ies, setIes] = useState<Institucion[]>([]);
  const [ieId, setIeId] = useState(String(u.institucion_id ?? ""));
  const [error, setError] = useState("");

  useEffect(() => {
    if (ugelId)
      api(`/catalogos/instituciones?ugel_id=${ugelId}`)
        .then((r) => r.json())
        .then(setIes);
  }, [ugelId]);

  const guardar = async () => {
    setError("");
    const r = await api(`/admin/usuarios/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        rol,
        ugel_id: Number(ugelId) || null,
        institucion_id: Number(ieId) || null,
      }),
    });
    if (r.ok) onCerrar(true);
    else setError((await r.json()).error ?? "No se pudo guardar");
  };

  const sinUgel = rol === "ADMIN" || rol === "DREA";
  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Editar a {u.nombres}</h3>
        <p className="ayuda">{u.email}</p>
        <div className="grid2">
          <label>
            Rol
            <select value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROL_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          {!sinUgel && (
            <label>
              UGEL
              <select
                value={ugelId}
                onChange={(e) => {
                  setUgelId(e.target.value);
                  setIeId("");
                }}
                disabled={yo.rol === "UGEL"}
              >
                {ugels.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
          {rol === "DIRECTOR" && (
            <label className="col2">
              Institución
              <select value={ieId} onChange={(e) => setIeId(e.target.value)}>
                <option value="">Selecciona…</option>
                {ies.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.codigo_modular} · {i.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="fila">
          <button onClick={guardar}>Guardar</button>
          <button className="secundario" onClick={() => onCerrar(false)}>
            Cancelar
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

function CambiarEstado({
  u,
  onCerrar,
}: {
  u: UsuarioAdmin;
  onCerrar: (c: boolean) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const accion = u.activo ? "desactivar" : "reactivar";
  const enviar = async () => {
    const r = await api(`/admin/usuarios/${u.id}/${accion}`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    if (r.ok) onCerrar(true);
    else setError((await r.json()).error ?? "No se pudo completar");
  };
  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>
          {u.activo ? "Desactivar" : "Reactivar"} a {u.nombres}
        </h3>
        <p className="ayuda">
          {u.activo
            ? "Perderá el acceso de inmediato. Podrás reactivarlo después."
            : "Recuperará el acceso con su rol actual."}
        </p>
        <label>
          Motivo
          <textarea
            rows={2}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </label>
        <div className="fila">
          <button
            className={u.activo ? "peligro" : ""}
            disabled={motivo.trim().length < 5}
            onClick={enviar}
          >
            {u.activo ? "Desactivar" : "Reactivar"}
          </button>
          <button className="secundario" onClick={() => onCerrar(false)}>
            Cancelar
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
