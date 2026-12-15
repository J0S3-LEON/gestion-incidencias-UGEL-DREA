import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { leerCSV } from "../lib/csv";
import type { Columna } from "../lib/exportar";
import {
  NIVELES,
  type Area,
  type InstitucionAdmin,
  type Ugel,
  type UgelAdmin,
  type Usuario,
} from "../lib/tipos";
import { BotonesExportar } from "./BotonesExportar";

type Seccion = "instituciones" | "ugel" | "areas";
const BASE = "/admin/estructura";

/** Lee el mensaje de error de una respuesta, con el detalle por campo si lo hay. */
async function errorDe(r: Response) {
  const j = (await r.json().catch(() => ({}))) as {
    error?: string;
    campos?: Record<string, string>;
  };
  const campos = j.campos ? Object.values(j.campos).join(" · ") : "";
  return [j.error ?? "No se pudo guardar", campos].filter(Boolean).join(": ");
}

/** Spec 03: estructura institucional. El usuario UGEL solo ve sus instituciones. */
export function Estructura({ yo }: { yo: Usuario }) {
  const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
  const [seccion, setSeccion] = useState<Seccion>("instituciones");
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const cargarUgels = useCallback(
    () =>
      fetch("/api/publico/ugel", { cache: "no-store" })
        .then((r) => r.json())
        .then(setUgels),
    [],
  );
  useEffect(() => {
    cargarUgels();
  }, [cargarUgels]);

  return (
    <>
      {regional && (
        <nav className="tabs">
          {(
            [
              ["instituciones", "Instituciones"],
              ["ugel", "UGEL"],
              ["areas", "Áreas"],
            ] as const
          ).map(([k, t]) => (
            <button
              key={k}
              className={seccion === k ? "activo" : "secundario"}
              onClick={() => setSeccion(k)}
            >
              {t}
            </button>
          ))}
        </nav>
      )}
      {seccion === "instituciones" && <Instituciones yo={yo} ugels={ugels} />}
      {seccion === "ugel" && regional && <Ugels onCambio={cargarUgels} />}
      {seccion === "areas" && regional && <Areas />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Instituciones
// ---------------------------------------------------------------------------
const COLUMNAS_IE: Columna<InstitucionAdmin>[] = [
  { titulo: "Cód. modular", valor: (i) => i.codigo_modular, ancho: 12 },
  { titulo: "Nombre", valor: (i) => i.nombre, ancho: 40 },
  { titulo: "Nivel", valor: (i) => i.nivel, ancho: 12 },
  { titulo: "Distrito", valor: (i) => i.distrito, ancho: 20 },
  { titulo: "UGEL", valor: (i) => i.ugel, ancho: 24 },
  { titulo: "Usuarios activos", valor: (i) => i.usuarios, ancho: 10 },
  {
    titulo: "Estado",
    valor: (i) => (i.activo ? "Activa" : "Inactiva"),
    ancho: 10,
  },
];

function Instituciones({ yo, ugels }: { yo: Usuario; ugels: Ugel[] }) {
  const [q, setQ] = useState("");
  const [ugelId, setUgelId] = useState("");
  const [nivel, setNivel] = useState("");
  const [activo, setActivo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<InstitucionAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [editar, setEditar] = useState<InstitucionAdmin | "nueva" | null>(null);
  const [estado, setEstado] = useState<InstitucionAdmin | null>(null);
  const [importar, setImportar] = useState(false);

  const query = () =>
    new URLSearchParams({ q, ugel_id: ugelId, nivel, activo }).toString();
  const cargar = useCallback(async () => {
    const j = await api(
      `${BASE}/instituciones?${query()}&pagina=${pagina}`,
    ).then((r) => r.json());
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, ugelId, nivel, activo, pagina]);
  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);

  const filtro =
    (set: (v: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      set(e.target.value);
      setPagina(1);
    };
  const paginas = Math.max(1, Math.ceil(total / 20));
  const cerrar = (c: boolean) => {
    setEditar(null);
    setEstado(null);
    setImportar(false);
    if (c) cargar();
  };

  return (
    <section className="tarjeta">
      <div className="cabecera">
        <h2>
          Instituciones educativas <small className="ayuda">({total})</small>
        </h2>
        <div className="fila">
          <button onClick={() => setEditar("nueva")}>Nueva</button>
          <button className="secundario" onClick={() => setImportar(true)}>
            Importar CSV
          </button>
          <BotonesExportar
            nombre="instituciones"
            titulo="Instituciones educativas"
            columnas={COLUMNAS_IE}
            obtener={() =>
              api(`${BASE}/instituciones/exportar?${query()}`).then((r) =>
                r.json(),
              )
            }
          />
        </div>
      </div>
      <div className="filtros">
        <input
          placeholder="Buscar por nombre o código modular"
          value={q}
          onChange={filtro(setQ)}
        />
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
        <select value={nivel} onChange={filtro(setNivel)}>
          <option value="">Todos los niveles</option>
          {NIVELES.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select value={activo} onChange={filtro(setActivo)}>
          <option value="">Activas e inactivas</option>
          <option value="1">Solo activas</option>
          <option value="0">Solo inactivas</option>
        </select>
      </div>
      <div className="tabla-scroll">
        <table>
          <thead>
            <tr>
              <th>Institución</th>
              <th>Nivel</th>
              <th>UGEL / Distrito</th>
              <th>Usuarios</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {datos.map((i) => (
              <tr key={i.id} className={i.activo ? "" : "inactivo"}>
                <td>
                  {i.nombre}
                  <br />
                  <small>{i.codigo_modular}</small>
                </td>
                <td>{i.nivel}</td>
                <td>
                  {i.ugel}
                  <br />
                  <small>{i.distrito}</small>
                </td>
                <td>{i.usuarios}</td>
                <td>
                  <span
                    className={`estado ${i.activo ? "aprobada" : "anulada"}`}
                  >
                    {i.activo ? "Activa" : "Inactiva"}
                  </span>
                </td>
                <td>
                  <div className="fila">
                    <button className="secundario" onClick={() => setEditar(i)}>
                      Editar
                    </button>
                    <button
                      className={i.activo ? "peligro" : ""}
                      onClick={() => setEstado(i)}
                    >
                      {i.activo ? "Desactivar" : "Reactivar"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!datos.length && (
              <tr>
                <td colSpan={6} className="ayuda">
                  No hay instituciones con esos filtros.
                </td>
              </tr>
            )}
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
        <EditarIE
          ie={editar === "nueva" ? null : editar}
          yo={yo}
          ugels={ugels}
          onCerrar={cerrar}
        />
      )}
      {estado && <EstadoIE ie={estado} onCerrar={cerrar} />}
      {importar && <ImportarCSV yo={yo} onCerrar={cerrar} />}
    </section>
  );
}

function EditarIE({
  ie,
  yo,
  ugels,
  onCerrar,
}: {
  ie: InstitucionAdmin | null;
  yo: Usuario;
  ugels: Ugel[];
  onCerrar: (c: boolean) => void;
}) {
  const [f, setF] = useState({
    codigo_modular: ie?.codigo_modular ?? "",
    nombre: ie?.nombre ?? "",
    nivel: ie?.nivel ?? "PRIMARIA",
    distrito: ie?.distrito ?? "",
    ugel_id: String(ie?.ugel_id ?? yo.ugel_id ?? ugels[0]?.id ?? ""),
  });
  const [error, setError] = useState("");
  const campo =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  const guardar = async () => {
    setError("");
    const r = await api(
      ie ? `${BASE}/instituciones/${ie.id}` : `${BASE}/instituciones`,
      {
        method: ie ? "PATCH" : "POST",
        body: JSON.stringify({ ...f, ugel_id: Number(f.ugel_id) }),
      },
    );
    if (r.ok) onCerrar(true);
    else setError(await errorDe(r));
  };

  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{ie ? `Editar ${ie.nombre}` : "Nueva institución educativa"}</h3>
        <div className="grid2">
          <label>
            Código modular
            <input
              inputMode="numeric"
              maxLength={7}
              value={f.codigo_modular}
              onChange={campo("codigo_modular")}
            />
          </label>
          <label>
            Nivel
            <select value={f.nivel} onChange={campo("nivel")}>
              {NIVELES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="col2">
            Nombre
            <input value={f.nombre} onChange={campo("nombre")} />
          </label>
          <label>
            Distrito
            <input value={f.distrito} onChange={campo("distrito")} />
          </label>
          <label>
            UGEL
            <select
              value={f.ugel_id}
              onChange={campo("ugel_id")}
              disabled={yo.rol === "UGEL"}
            >
              {ugels.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </label>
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

function EstadoIE({
  ie,
  onCerrar,
}: {
  ie: InstitucionAdmin;
  onCerrar: (c: boolean) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const accion = ie.activo ? "desactivar" : "reactivar";
  const enviar = async () => {
    const r = await api(`${BASE}/instituciones/${ie.id}/${accion}`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    if (r.ok) onCerrar(true);
    else setError(await errorDe(r));
  };
  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>
          {ie.activo ? "Desactivar" : "Reactivar"} {ie.nombre}
        </h3>
        <p className="ayuda">
          {ie.activo
            ? "Dejará de aparecer en las listas y no podrá asignarse a directores."
            : "Volverá a estar disponible para asignar."}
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
            className={ie.activo ? "peligro" : ""}
            disabled={motivo.trim().length < 5}
            onClick={enviar}
          >
            {ie.activo ? "Desactivar" : "Reactivar"}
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

const LOTE = 500;

/** HU-03.5: lee el CSV en el navegador y lo envía en lotes de 500 filas. */
function ImportarCSV({
  yo,
  onCerrar,
}: {
  yo: Usuario;
  onCerrar: (c: boolean) => void;
}) {
  const [filas, setFilas] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState("");
  const [progreso, setProgreso] = useState<number | null>(null);
  const [resultado, setResultado] = useState<{
    creadas: number;
    actualizadas: number;
    errores: { fila: number; error: string }[];
  } | null>(null);

  const leer = async (archivo?: File) => {
    setError("");
    setResultado(null);
    if (!archivo) return;
    const datos = leerCSV(await archivo.text());
    const faltan = ["codigo_modular", "nombre", "nivel", "distrito"].filter(
      (k) => !(k in (datos[0] ?? {})),
    );
    if (!datos.length) setError("El archivo no tiene filas.");
    else if (faltan.length) setError(`Faltan columnas: ${faltan.join(", ")}`);
    setFilas(faltan.length ? [] : datos);
  };

  const importar = async () => {
    const total = { creadas: 0, actualizadas: 0, errores: [] as { fila: number; error: string }[] };
    setProgreso(0);
    for (let i = 0; i < filas.length; i += LOTE) {
      const r = await api(`${BASE}/instituciones/importar`, {
        method: "POST",
        body: JSON.stringify({ filas: filas.slice(i, i + LOTE), inicio: i + 2 }),
      });
      if (!r.ok) {
        setError(await errorDe(r));
        break;
      }
      const j = (await r.json()) as typeof total;
      total.creadas += j.creadas;
      total.actualizadas += j.actualizadas;
      total.errores.push(...j.errores);
      setProgreso(Math.min(filas.length, i + LOTE));
    }
    setResultado(total);
    setProgreso(null);
  };

  return (
    <div className="modal-fondo" onClick={() => progreso === null && onCerrar(!!resultado)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Importar instituciones</h3>
        <p className="ayuda">
          CSV con las columnas <code>codigo_modular, nombre, nivel, distrito{yo.rol === "UGEL" ? "" : ", ugel"}</code>
          {yo.rol === "UGEL"
            ? " (todas se registran en tu UGEL)."
            : " (ugel es el código, por ejemplo UGEL-HUAMANGA)."}{" "}
          Si el código modular ya existe, se actualizan sus datos.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => leer(e.target.files?.[0])}
        />
        {filas.length > 0 && !resultado && (
          <p>
            {filas.length} filas listas para importar
            {progreso !== null && ` · enviadas ${progreso}`}
          </p>
        )}
        {resultado && (
          <>
            <p className="ok">
              {resultado.creadas} creadas · {resultado.actualizadas} actualizadas ·{" "}
              {resultado.errores.length} con error
            </p>
            {resultado.errores.length > 0 && (
              <ul className="historial">
                {resultado.errores.slice(0, 100).map((e) => (
                  <li key={e.fila}>
                    Fila {e.fila}: {e.error}
                  </li>
                ))}
                {resultado.errores.length > 100 && (
                  <li>… y {resultado.errores.length - 100} más</li>
                )}
              </ul>
            )}
          </>
        )}
        <div className="fila">
          {!resultado && (
            <button disabled={!filas.length || progreso !== null} onClick={importar}>
              {progreso !== null ? "Importando…" : "Importar"}
            </button>
          )}
          <button
            className="secundario"
            disabled={progreso !== null}
            onClick={() => onCerrar(!!resultado)}
          >
            {resultado ? "Cerrar" : "Cancelar"}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// UGEL
// ---------------------------------------------------------------------------
function Ugels({ onCambio }: { onCambio: () => void }) {
  const [datos, setDatos] = useState<UgelAdmin[]>([]);
  const [editar, setEditar] = useState<UgelAdmin | "nueva" | null>(null);
  const cargar = useCallback(
    () => api(`${BASE}/ugel`).then((r) => r.json()).then(setDatos),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <section className="tarjeta">
      <div className="cabecera">
        <h2>
          UGEL <small className="ayuda">({datos.length})</small>
        </h2>
        <button onClick={() => setEditar("nueva")}>Nueva</button>
      </div>
      <div className="tabla-scroll">
        <table>
          <thead>
            <tr>
              <th>UGEL</th>
              <th>Provincia</th>
              <th>II.EE. activas</th>
              <th>Usuarios activos</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {datos.map((g) => (
              <tr key={g.id}>
                <td>
                  {g.nombre}
                  <br />
                  <small>{g.codigo}</small>
                </td>
                <td>{g.provincia}</td>
                <td>{g.instituciones}</td>
                <td>{g.usuarios}</td>
                <td>
                  <button className="secundario" onClick={() => setEditar(g)}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editar && (
        <EditarUgel
          g={editar === "nueva" ? null : editar}
          onCerrar={(c) => {
            setEditar(null);
            if (c) {
              cargar();
              onCambio();
            }
          }}
        />
      )}
    </section>
  );
}

function EditarUgel({
  g,
  onCerrar,
}: {
  g: UgelAdmin | null;
  onCerrar: (c: boolean) => void;
}) {
  const [f, setF] = useState({
    codigo: g?.codigo ?? "UGEL-",
    nombre: g?.nombre ?? "UGEL ",
    provincia: g?.provincia ?? "",
  });
  const [error, setError] = useState("");
  const guardar = async () => {
    const r = await api(g ? `${BASE}/ugel/${g.id}` : `${BASE}/ugel`, {
      method: g ? "PATCH" : "POST",
      body: JSON.stringify(f),
    });
    if (r.ok) onCerrar(true);
    else setError(await errorDe(r));
  };
  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{g ? `Editar ${g.nombre}` : "Nueva UGEL"}</h3>
        <div className="grid2">
          {(["codigo", "provincia", "nombre"] as const).map((k) => (
            <label key={k} className={k === "nombre" ? "col2" : ""}>
              {k === "codigo" ? "Código" : k === "nombre" ? "Nombre" : "Provincia"}
              <input
                value={f[k]}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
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

// ---------------------------------------------------------------------------
// Áreas
// ---------------------------------------------------------------------------
function Areas() {
  const [datos, setDatos] = useState<Area[]>([]);
  const [nueva, setNueva] = useState("");
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(
    () => api(`${BASE}/areas`).then((r) => r.json()).then(setDatos),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  const ejecutar = async (path: string, method: string, body?: unknown) => {
    setError("");
    const r = await api(`${BASE}/areas${path}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) {
      setError(await errorDe(r));
      return false;
    }
    await cargar();
    return true;
  };

  return (
    <section className="tarjeta">
      <h2>Áreas responsables</h2>
      <form
        className="fila"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await ejecutar("", "POST", { nombre: nueva })) setNueva("");
        }}
      >
        <input
          placeholder="Nombre de la nueva área"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
        />
        <button disabled={nueva.trim().length < 3}>Agregar</button>
      </form>
      {error && <p className="error">{error}</p>}
      <div className="tabla-scroll">
        <table>
          <tbody>
            {datos.map((a) => (
              <tr key={a.id} className={a.activo ? "" : "inactivo"}>
                <td>
                  {editando?.id === a.id ? (
                    <input
                      autoFocus
                      value={editando.nombre}
                      onChange={(e) =>
                        setEditando({ ...editando, nombre: e.target.value })
                      }
                    />
                  ) : (
                    a.nombre
                  )}
                </td>
                <td>
                  <span className={`estado ${a.activo ? "aprobada" : "anulada"}`}>
                    {a.activo ? "Activa" : "Inactiva"}
                  </span>
                </td>
                <td>
                  <div className="fila">
                    {editando?.id === a.id ? (
                      <>
                        <button
                          onClick={async () => {
                            if (
                              await ejecutar(`/${a.id}`, "PATCH", {
                                nombre: editando.nombre,
                              })
                            )
                              setEditando(null);
                          }}
                        >
                          Guardar
                        </button>
                        <button
                          className="secundario"
                          onClick={() => setEditando(null)}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="secundario"
                          onClick={() => setEditando({ id: a.id, nombre: a.nombre })}
                        >
                          Renombrar
                        </button>
                        <button
                          className={a.activo ? "peligro" : ""}
                          onClick={() =>
                            ejecutar(
                              `/${a.id}/${a.activo ? "desactivar" : "reactivar"}`,
                              "POST",
                            )
                          }
                        >
                          {a.activo ? "Desactivar" : "Reactivar"}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
