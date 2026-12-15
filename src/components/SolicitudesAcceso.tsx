import { useCallback, useEffect, useState } from "react";
import { CircleAlertIcon, MailIcon, PhoneIcon } from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import {
  NIVELES,
  ROL_LABEL,
  rolConInstitucion,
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
import {
  Campo,
  DosLineas,
  Estado,
  FilaVacia,
  Modal,
  Paginacion,
  Seccion,
  Seleccion,
  errorDe,
  type Tono,
} from "./comun";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const ESTADOS: EstadoAcceso[] = [
  "PENDIENTE",
  "APROBADA",
  "RECHAZADA",
  "ANULADA",
];
const TONO: Record<EstadoAcceso, Tono> = {
  PENDIENTE: "pendiente",
  APROBADA: "ok",
  RECHAZADA: "error",
  ANULADA: "neutro",
};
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

  return (
    <Seccion
      titulo="Bandeja de solicitudes"
      descripcion={
        yo.rol === "UGEL"
          ? "Solicitudes de tu UGEL"
          : "Solicitudes de toda la región"
      }
      acciones={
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
      }
    >
      <Tabs
        value={estado}
        onValueChange={(v) => {
          setEstado(v as EstadoAcceso);
          setPagina(1);
        }}
      >
        <TabsList>
          {ESTADOS.map((e) => (
            <TabsTrigger key={e} value={e}>
              {titulo(e)}s
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Solicitante</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>UGEL / Institución</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!cargando && datos.length === 0 && (
              <FilaVacia
                columnas={5}
                titulo={`No hay solicitudes ${titulo(estado).toLowerCase()}s`}
                texto={
                  estado === "PENDIENTE"
                    ? "Cuando alguien pida acceso aparecerá aquí."
                    : undefined
                }
              />
            )}
            {!cargando &&
              datos.map((s) => (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => setSel(s)}
                >
                  <TableCell>
                    <DosLineas
                      principal={s.nombres}
                      secundario={`${s.codigo} · ${s.email}`}
                    />
                  </TableCell>
                  <TableCell>{ROL_LABEL[s.cargo]}</TableCell>
                  <TableCell>
                    <DosLineas
                      principal={s.ugel}
                      secundario={
                        s.nombre_institucion &&
                        `${s.nombre_institucion} (${s.codigo_modular})`
                      }
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.creado_en.slice(0, 10)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant={s.estado === "PENDIENTE" ? "default" : "outline"}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSel(s);
                      }}
                    >
                      {s.estado === "PENDIENTE" ? "Revisar" : "Ver"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      <Paginacion pagina={pagina} total={total} onCambiar={setPagina} />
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
    </Seccion>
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

const MENSAJE_EXITO: Record<string, string> = {
  aprobar: "Solicitud aprobada: el usuario ya puede activar su cuenta",
  rechazar: "Solicitud rechazada",
  anular: "Solicitud anulada",
  reabrir: "La solicitud volvió a pendiente",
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
  const [confirmar, setConfirmar] = useState(false);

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
    if (r.ok) {
      avisar.exito(MENSAJE_EXITO[accion] ?? "Listo", s.nombres);
      onCerrar(true);
    } else setError(await errorDe(r));
  };

  const motivoOk = motivo.trim().length >= 5;

  return (
    <Modal
      ancho="sm:max-w-2xl"
      onCerrar={() => onCerrar(false)}
      titulo={
        <span className="flex items-center gap-3">
          {s.nombres} <Estado tono={TONO[s.estado]}>{titulo(s.estado)}</Estado>
        </span>
      }
      descripcion={`${s.codigo} · registrada el ${s.creado_en.slice(0, 10)}`}
    >
      <div className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
        <Dato etiqueta="Solicita">{ROL_LABEL[s.cargo]}</Dato>
        <Dato etiqueta="UGEL">{s.ugel}</Dato>
        <Dato etiqueta="DNI">{s.dni}</Dato>
        <Dato etiqueta="Contacto">
          <span className="flex flex-col">
            <span className="flex items-center gap-1.5">
              <MailIcon className="size-3.5 text-muted-foreground" /> {s.email}
            </span>
            {s.celular && (
              <span className="flex items-center gap-1.5">
                <PhoneIcon className="size-3.5 text-muted-foreground" />{" "}
                {s.celular}
              </span>
            )}
          </span>
        </Dato>
        {s.nombre_institucion && (
          <Dato etiqueta="Institución" className="sm:col-span-2">
            {s.nombre_institucion} ({s.codigo_modular})
          </Dato>
        )}
        {s.motivo && (
          <Dato etiqueta="Motivo del solicitante" className="sm:col-span-2">
            “{s.motivo}”
          </Dato>
        )}
      </div>

      {s.estado === "PENDIENTE" && (
        <Aprobar
          s={s}
          yo={yo}
          ocupado={ocupado}
          onAprobar={(b) => enviar("aprobar", b)}
        />
      )}

      <Separator />
      <div className="flex flex-col gap-3">
        <Campo
          label={
            s.estado === "PENDIENTE"
              ? "Motivo (para rechazar o anular)"
              : s.estado === "APROBADA"
                ? "Motivo para revertir la aprobación"
                : "Motivo para reactivar"
          }
        >
          <Textarea
            rows={2}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={
              s.estado === "PENDIENTE"
                ? "Ej.: DNI no coincide con el padrón"
                : "Ej.: Se rechazó por un error de verificación"
            }
          />
        </Campo>
        <div className="flex flex-wrap gap-2">
          {s.estado === "PENDIENTE" ? (
            <>
              <Button
                variant="destructive"
                disabled={ocupado || !motivoOk}
                onClick={() => enviar("rechazar", { comentario: motivo })}
              >
                Rechazar
              </Button>
              <Button
                variant="outline"
                disabled={ocupado || !motivoOk}
                onClick={() => enviar("anular", { motivo })}
              >
                Anular
              </Button>
            </>
          ) : s.estado === "APROBADA" ? (
            confirmar ? (
              <>
                <Button
                  variant="destructive"
                  disabled={ocupado}
                  onClick={() => enviar("reabrir", { motivo })}
                >
                  Sí, revertir y desactivar usuario
                </Button>
                <Button variant="ghost" onClick={() => setConfirmar(false)}>
                  Cancelar
                </Button>
              </>
            ) : (
              <Button
                variant="destructive"
                disabled={ocupado || !motivoOk}
                onClick={() => setConfirmar(true)}
              >
                Revertir aprobación
              </Button>
            )
          ) : (
            <Button
              disabled={ocupado || !motivoOk}
              onClick={() => enviar("reabrir", { motivo })}
            >
              Reactivar (volver a pendiente)
            </Button>
          )}
        </div>
        {confirmar && (
          <p className="text-sm text-muted-foreground">
            Se desactivará el usuario creado y la solicitud volverá a pendiente.
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>

      <Separator />
      <div className="flex flex-col gap-3">
        <h4 className="text-sm font-medium">Historial</h4>
        <ol className="relative ml-1.5 flex flex-col gap-4 border-l pl-5">
          {historial.map((h, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-primary" />
              <p>
                <span className="font-medium">
                  {ACCION_LABEL[h.accion] ?? h.accion}
                </span>
                <span className="text-muted-foreground">
                  {" "}
                  · {h.usuario ?? "solicitante"}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">{h.creado_en}</p>
              {h.detalle?.motivo && (
                <p className="mt-1 text-muted-foreground">
                  “{h.detalle.motivo}”
                </p>
              )}
              {h.detalle?.rol && (
                <p className="mt-1 text-muted-foreground">
                  Rol: {ROL_LABEL[h.detalle.rol as Rol] ?? h.detalle.rol}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Modal>
  );
}

function Dato({
  etiqueta,
  children,
  className,
}: {
  etiqueta: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <div className="font-medium">{children}</div>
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
  const conIE = rolConInstitucion(rol);
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
      <h4 className="text-sm font-medium">Aprobar y asignar</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Rol a asignar">
          <Seleccion
            value={rol}
            onChange={(e) => setRol(e.target.value as Rol)}
          >
            {roles.map((r) => (
              <NativeSelectOption key={r} value={r}>
                {ROL_LABEL[r]}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        {!sinUgel && (
          <Campo label="UGEL">
            <Seleccion
              value={ugelId}
              onChange={(e) => setUgelId(e.target.value)}
              disabled={yo.rol === "UGEL"}
            >
              {ugels.map((u) => (
                <NativeSelectOption key={u.id} value={u.id}>
                  {u.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        )}
        {conIE && (
          <Campo label="Institución" className="sm:col-span-2">
            <Seleccion value={ieId} onChange={(e) => setIeId(e.target.value)}>
              <NativeSelectOption value="">Selecciona…</NativeSelectOption>
              {ies.map((i) => (
                <NativeSelectOption key={i.id} value={i.id}>
                  {i.codigo_modular} · {i.nombre}
                </NativeSelectOption>
              ))}
              {s.codigo_modular &&
                !ies.some((i) => i.codigo_modular === s.codigo_modular) && (
                  <NativeSelectOption value="nueva">
                    + Registrar “{s.nombre_institucion}” ({s.codigo_modular})
                  </NativeSelectOption>
                )}
            </Seleccion>
          </Campo>
        )}
        {conIE && ieId === "nueva" && (
          <>
            <Campo label="Nivel">
              <Seleccion
                value={nivel}
                onChange={(e) => setNivel(e.target.value)}
              >
                {NIVELES.map((n) => (
                  <NativeSelectOption key={n}>{n}</NativeSelectOption>
                ))}
              </Seleccion>
            </Campo>
            <Campo label="Distrito">
              <Input
                value={distrito}
                onChange={(e) => setDistrito(e.target.value)}
              />
            </Campo>
          </>
        )}
      </div>
      <Button
        className="self-start"
        disabled={ocupado}
        onClick={() =>
          onAprobar({
            rol,
            ugel_id: Number(ugelId),
            institucion_id:
              conIE && ieId && ieId !== "nueva" ? Number(ieId) : null,
            nueva_institucion:
              conIE && ieId === "nueva" ? { nivel, distrito } : null,
          })
        }
      >
        Aprobar solicitud
      </Button>
    </div>
  );
}
