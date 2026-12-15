import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import {
  NIVELES,
  ROL_LABEL,
  rolesAsignables,
  type EstadoAcceso,
  type EventoHistorial,
  type Institucion,
  type Rol,
  type SolicitudAcceso,
  type Ugel,
  type Usuario,
} from "../lib/tipos";
import { BotonesExportar } from "./BotonesExportar";

const ESTADOS: EstadoAcceso[] = [
  "PENDIENTE",
  "APROBADA",
  "RECHAZADA",
  "ANULADA",
];
const titulo = (e: string) => e.charAt(0) + e.slice(1).toLowerCase();

const COLUMNAS: Columna<SolicitudAcceso>[] = [
  { titulo: "Código", valor: (s) => s.codigo, ancho: 18 },
  { titulo: "Estado", valor: (s) => s.estado, ancho: 12 },
  { titulo: "Nombres", valor: (s) => s.nombres, ancho: 30 },
  { titulo: "DNI", valor: (s) => s.dni, ancho: 11 },
  { titulo: "Correo", valor: (s) => s.email, ancho: 30 },
  { titulo: "Celular", valor: (s) => s.celular, ancho: 12 },
  { titulo: "Cargo", valor: (s) => ROL_LABEL[s.cargo], ancho: 16 },
  { titulo: "UGEL", valor: (s) => s.ugel, ancho: 22 },
  { titulo: "Cód. modular", valor: (s) => s.codigo_modular, ancho: 12 },
  { titulo: "Institución", valor: (s) => s.nombre_institucion, ancho: 28 },
  { titulo: "Registrada", valor: (s) => s.creado_en, ancho: 18 },
  { titulo: "Revisada por", valor: (s) => s.revisado_por, ancho: 24 },
  { titulo: "Revisada", valor: (s) => s.revisado_en, ancho: 18 },
  { titulo: "Motivo revisión", valor: (s) => s.comentario_revision, ancho: 30 },
];

/** Specs 01 y 01.1: bandeja de solicitudes de acceso. */
export function SolicitudesAcceso({ yo }: { yo: Usuario }) {
  const [estado, setEstado] = useState<EstadoAcceso>("PENDIENTE");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<SolicitudAcceso[]>([]);
  const [total, setTotal] = useState(0);
  const [sel, setSel] = useState<SolicitudAcceso | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    const j = await api(
      `/admin/solicitudes-acceso?estado=${estado}&pagina=${pagina}`,
    ).then((r) => r.json());
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    setCargando(false);
  }, [estado, pagina]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <section className="tarjeta">
      <div className="cabecera">
        <h2>Solicitudes de acceso</h2>
        <BotonesExportar
          nombre={`solicitudes-acceso-${estado.toLowerCase()}`}
          titulo={`Solicitudes de acceso (${titulo(estado)})`}
          columnas={COLUMNAS}
          obtener={() =>
            api(`/admin/solicitudes-acceso/exportar?estado=${estado}`).then(
              (r) => r.json(),
            )
          }
        />
      </div>
      <div className="tabs">
        {ESTADOS.map((e) => (
          <button
            key={e}
            className={e === estado ? "activo" : "secundario"}
            onClick={() => {
              setEstado(e);
              setPagina(1);
            }}
          >
            {titulo(e)}
          </button>
        ))}
      </div>
      {cargando ? (
        <p>Cargando…</p>
      ) : datos.length === 0 ? (
        <p className="ayuda">No hay solicitudes en este estado.</p>
      ) : (
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Solicitante</th>
                <th>Cargo</th>
                <th>UGEL</th>
                <th>Institución</th>
                <th>Fecha</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {datos.map((s) => (
                <tr key={s.id}>
                  <td>{s.codigo}</td>
                  <td>
                    {s.nombres}
                    <br />
                    <small>
                      {s.email} · DNI {s.dni}
                    </small>
                  </td>
                  <td>{ROL_LABEL[s.cargo]}</td>
                  <td>{s.ugel}</td>
                  <td>
                    {s.nombre_institucion ? (
                      <>
                        {s.nombre_institucion}
                        <br />
                        <small>{s.codigo_modular}</small>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {s.creado_en.slice(0, 10)}
                    {s.comentario_revision && (
                      <>
                        <br />
                        <small>{s.comentario_revision}</small>
                      </>
                    )}
                  </td>
                  <td>
                    <button
                      className={s.estado === "PENDIENTE" ? "" : "secundario"}
                      onClick={() => setSel(s)}
                    >
                      {s.estado === "PENDIENTE" ? "Revisar" : "Ver"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
      {sel && (
        <Detalle
          s={sel}
          yo={yo}
          onCerrar={(cambio) => {
            setSel(null);
            if (cambio) cargar();
          }}
        />
      )}
    </section>
  );
}

const ACCION_LABEL: Record<string, string> = {
  CREAR: "Registró la solicitud",
  APROBAR: "Aprobó",
  RECHAZAR: "Rechazó",
  ANULAR: "Anuló",
  REACTIVAR: "Reactivó (volvió a pendiente)",
  REVERTIR_APROBACION: "Revirtió la aprobación",
};

function Detalle({
  s,
  yo,
  onCerrar,
}: {
  s: SolicitudAcceso;
  yo: Usuario;
  onCerrar: (cambio: boolean) => void;
}) {
  const [historial, setHistorial] = useState<EventoHistorial[]>([]);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api(`/admin/solicitudes-acceso/${s.id}/historial`)
      .then((r) => r.json())
      .then(setHistorial);
  }, [s.id]);

  const enviar = async (accion: string, body: unknown) => {
    setOcupado(true);
    setError("");
    const r = await api(`/admin/solicitudes-acceso/${s.id}/${accion}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setOcupado(false);
    if (r.ok) onCerrar(true);
    else setError((await r.json()).error ?? "No se pudo completar");
  };

  const motivoOk = motivo.trim().length >= 5;

  return (
    <div className="modal-fondo" onClick={() => onCerrar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="cabecera">
          <h3>{s.codigo}</h3>
          <span className={`estado ${s.estado.toLowerCase()}`}>
            {titulo(s.estado)}
          </span>
        </div>
        <p>
          <strong>{s.nombres}</strong> · {s.email} · DNI {s.dni}
          {s.celular && ` · ${s.celular}`}
        </p>
        <p>
          Solicita: <strong>{ROL_LABEL[s.cargo]}</strong> en {s.ugel}
        </p>
        {s.nombre_institucion && (
          <p>
            I.E.: {s.nombre_institucion} ({s.codigo_modular})
          </p>
        )}
        {s.motivo && <p className="ayuda">“{s.motivo}”</p>}

        {s.estado === "PENDIENTE" && (
          <Aprobar
            s={s}
            yo={yo}
            ocupado={ocupado}
            onAprobar={(b) => enviar("aprobar", b)}
          />
        )}

        <hr />
        <label>
          Motivo{s.estado === "PENDIENTE" ? " (para rechazar o anular)" : ""}
          <textarea
            rows={2}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={
              s.estado === "PENDIENTE"
                ? "Ej.: DNI no coincide con el padrón"
                : "Ej.: Se rechazó por un error de verificación"
            }
          />
        </label>
        <div className="fila">
          {s.estado === "PENDIENTE" ? (
            <>
              <button
                className="peligro"
                disabled={ocupado || !motivoOk}
                onClick={() => enviar("rechazar", { comentario: motivo })}
              >
                Rechazar
              </button>
              <button
                className="secundario"
                disabled={ocupado || !motivoOk}
                onClick={() => enviar("anular", { motivo })}
              >
                Anular
              </button>
            </>
          ) : s.estado === "APROBADA" ? (
            <button
              className="peligro"
              disabled={ocupado || !motivoOk}
              onClick={() =>
                confirm(
                  "Se desactivará el usuario creado y la solicitud volverá a pendiente. ¿Continuar?",
                ) && enviar("reabrir", { motivo })
              }
            >
              Revertir aprobación
            </button>
          ) : (
            <button
              disabled={ocupado || !motivoOk}
              onClick={() => enviar("reabrir", { motivo })}
            >
              Reactivar (volver a pendiente)
            </button>
          )}
          <button className="secundario" onClick={() => onCerrar(false)}>
            Cerrar
          </button>
        </div>
        {error && <p className="error">{error}</p>}

        <hr />
        <h4>Historial</h4>
        <ol className="historial">
          {historial.map((h, i) => (
            <li key={i}>
              <small>{h.creado_en}</small> ·{" "}
              <strong>{ACCION_LABEL[h.accion] ?? h.accion}</strong>
              {h.usuario ? ` · ${h.usuario}` : " · solicitante"}
              {h.detalle?.motivo && (
                <>
                  <br />
                  <small>“{h.detalle.motivo}”</small>
                </>
              )}
              {h.detalle?.rol && (
                <>
                  <br />
                  <small>
                    Rol: {ROL_LABEL[h.detalle.rol as Rol] ?? h.detalle.rol}
                  </small>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Aprobar({
  s,
  yo,
  ocupado,
  onAprobar,
}: {
  s: SolicitudAcceso;
  yo: Usuario;
  ocupado: boolean;
  onAprobar: (body: unknown) => void;
}) {
  const roles = rolesAsignables(yo.rol);
  const [rol, setRol] = useState<Rol>(
    roles.includes(s.cargo) ? s.cargo : roles[0],
  );
  const [ugelId, setUgelId] = useState(String(s.ugel_id));
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const [ies, setIes] = useState<Institucion[]>([]);
  const [ieId, setIeId] = useState("");
  const [nivel, setNivel] = useState("PRIMARIA");
  const [distrito, setDistrito] = useState("");

  useEffect(() => {
    fetch("/api/publico/ugel")
      .then((r) => r.json())
      .then(setUgels);
  }, []);
  useEffect(() => {
    api(`/catalogos/instituciones?ugel_id=${ugelId}`)
      .then((r) => r.json())
      .then((lista: Institucion[]) => {
        setIes(lista);
        const coincide = lista.find(
          (i) => i.codigo_modular === s.codigo_modular,
        );
        setIeId(coincide ? String(coincide.id) : "");
      });
  }, [ugelId, s.codigo_modular]);

  const sinUgel = rol === "ADMIN" || rol === "DREA";
  return (
    <>
      <hr />
      <div className="grid2">
        <label>
          Rol a asignar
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
              onChange={(e) => setUgelId(e.target.value)}
              disabled={yo.rol === "UGEL"}
            >
              {ugels.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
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
              {s.codigo_modular &&
                !ies.some((i) => i.codigo_modular === s.codigo_modular) && (
                  <option value="nueva">
                    + Registrar “{s.nombre_institucion}” ({s.codigo_modular})
                  </option>
                )}
            </select>
          </label>
        )}
        {rol === "DIRECTOR" && ieId === "nueva" && (
          <>
            <label>
              Nivel
              <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
                {NIVELES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Distrito
              <input
                value={distrito}
                onChange={(e) => setDistrito(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <button
        disabled={ocupado}
        onClick={() =>
          onAprobar({
            rol,
            ugel_id: Number(ugelId),
            institucion_id:
              rol === "DIRECTOR" && ieId && ieId !== "nueva"
                ? Number(ieId)
                : null,
            nueva_institucion:
              rol === "DIRECTOR" && ieId === "nueva"
                ? { nivel, distrito }
                : null,
          })
        }
      >
        Aprobar
      </button>
    </>
  );
}
