import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2Icon,
  CircleAlertIcon,
  ClockIcon,
  LandmarkIcon,
  ListChecksIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import {
  PRIORIDADES,
  PRIORIDAD_LABEL,
  TIPOS_SERVICIO,
  TIPO_LABEL,
  type Area,
  type Servicio,
  type TipoServicio,
  type Usuario,
} from "../lib/tipos";
import { BotonesExportar } from "./BotonesExportar";
import {
  Campo,
  DosLineas,
  Estado,
  FilaVacia,
  Modal,
  Seccion,
  Seleccion,
  errorDe,
  type Tono,
} from "./comun";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const TONO_TIPO: Record<TipoServicio, Tono> = {
  SOLICITUD: "info",
  CONSULTA: "ok",
  QUEJA: "pendiente",
  INCIDENCIA: "error",
};
const plural = (t: TipoServicio) => `${TIPO_LABEL[t]}s`;
const dias = (n: number) => `${n} día${n === 1 ? "" : "s"} hábil${n === 1 ? "" : "es"}`;

/** Spec 04: catálogo de servicios. ADMIN y DREA además lo administran. */
export function Servicios({ yo }: { yo: Usuario }) {
  const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
  const [version, setVersion] = useState(0); // fuerza recargar el catálogo tras editar

  if (!regional) return <Catalogo version={version} />;
  return (
    <Tabs defaultValue="catalogo" className="gap-4">
      <TabsList>
        <TabsTrigger value="catalogo">
          <ListChecksIcon /> Catálogo
        </TabsTrigger>
        <TabsTrigger value="administrar">
          <PencilIcon /> Administrar
        </TabsTrigger>
      </TabsList>
      <TabsContent value="catalogo">
        <Catalogo version={version} />
      </TabsContent>
      <TabsContent value="administrar">
        <Administrar onCambio={() => setVersion((v) => v + 1)} />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------------------
// HU-04.1 Catálogo
// ---------------------------------------------------------------------------
function Catalogo({ version }: { version: number }) {
  const [datos, setDatos] = useState<Servicio[] | null>(null);
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState<"TODOS" | TipoServicio>("TODOS");
  const [sel, setSel] = useState<Servicio | null>(null);

  useEffect(() => {
    // Tras editar se omite la caché del navegador para ver el cambio al instante.
    fetch("/api/publico/servicios", version ? { cache: "no-store" } : {})
      .then((r) => r.json())
      .then(setDatos)
      .catch(() => setDatos([]));
  }, [version]);

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (datos ?? []).filter(
      (s) =>
        (tipo === "TODOS" || s.tipo === tipo) &&
        (!t ||
          s.nombre.toLowerCase().includes(t) ||
          (s.descripcion ?? "").toLowerCase().includes(t)),
    );
  }, [datos, q, tipo]);

  const cuenta = (t: TipoServicio) =>
    (datos ?? []).filter((s) => s.tipo === t).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="TODOS">
              Todos <Badge variant="secondary">{datos?.length ?? 0}</Badge>
            </TabsTrigger>
            {TIPOS_SERVICIO.map((t) => (
              <TabsTrigger key={t} value={t}>
                {plural(t)} <Badge variant="secondary">{cuenta(t)}</Badge>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative lg:w-80">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Buscar un servicio"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {datos === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : visibles.length === 0 ? (
        <Empty className="rounded-xl border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchIcon />
            </EmptyMedia>
            <EmptyTitle>No encontramos servicios</EmptyTitle>
            <EmptyDescription>
              Prueba con otra palabra o pregunta al asistente virtual.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((s) => (
            <Card
              key={s.id}
              role="button"
              tabIndex={0}
              onClick={() => setSel(s)}
              onKeyDown={(e) => e.key === "Enter" && setSel(s)}
              className="cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/30"
            >
              <CardHeader>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Estado tono={TONO_TIPO[s.tipo]}>{TIPO_LABEL[s.tipo]}</Estado>
                  <Badge variant="outline" className="gap-1">
                    <ClockIcon /> {dias(s.plazo_dias)}
                  </Badge>
                </div>
                <CardTitle className="leading-snug">{s.nombre}</CardTitle>
                {s.descripcion && (
                  <CardDescription className="line-clamp-2">
                    {s.descripcion}
                  </CardDescription>
                )}
              </CardHeader>
              <CardFooter className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <LandmarkIcon className="size-3.5" /> Atiende la{" "}
                  {s.instancia}
                </span>
                {s.area && (
                  <span className="flex items-center gap-1">
                    <Building2Icon className="size-3.5" /> {s.area}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <ListChecksIcon className="size-3.5" />{" "}
                  {s.requisitos.length} requisito
                  {s.requisitos.length === 1 ? "" : "s"}
                </span>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {sel && <DetalleServicio s={sel} onCerrar={() => setSel(null)} />}
    </div>
  );
}

function DetalleServicio({
  s,
  onCerrar,
}: {
  s: Servicio;
  onCerrar: () => void;
}) {
  return (
    <Modal
      titulo={s.nombre}
      descripcion={s.descripcion ?? undefined}
      onCerrar={onCerrar}
      pie={<Button onClick={onCerrar}>Entendido</Button>}
    >
      <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-4">
        <Dato etiqueta="Tipo">
          <Estado tono={TONO_TIPO[s.tipo]}>{TIPO_LABEL[s.tipo]}</Estado>
        </Dato>
        <Dato etiqueta="Plazo">{dias(s.plazo_dias)}</Dato>
        <Dato etiqueta="Atiende">{s.instancia}</Dato>
        <Dato etiqueta="Área">{s.area ?? "—"}</Dato>
      </div>
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-medium">Requisitos</h4>
        {s.requisitos.length ? (
          <ol className="flex flex-col gap-2">
            {s.requisitos.map((r, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                  {i + 1}
                </span>
                {r}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            No requiere documentos adicionales.
          </p>
        )}
      </div>
    </Modal>
  );
}

function Dato({
  etiqueta,
  children,
}: {
  etiqueta: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <div className="font-medium">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// HU-04.2 a HU-04.4 Administrar
// ---------------------------------------------------------------------------
const COLUMNAS: Columna<Servicio>[] = [
  { titulo: "Servicio", valor: (s) => s.nombre, ancho: 36 },
  { titulo: "Tipo", valor: (s) => TIPO_LABEL[s.tipo], ancho: 12 },
  { titulo: "Plazo (días hábiles)", valor: (s) => s.plazo_dias, ancho: 12 },
  { titulo: "Atiende", valor: (s) => s.instancia, ancho: 10 },
  { titulo: "Área", valor: (s) => s.area, ancho: 22 },
  { titulo: "Prioridad", valor: (s) => PRIORIDAD_LABEL[s.prioridad], ancho: 10 },
  { titulo: "Requisitos", valor: (s) => s.requisitos.join("; "), ancho: 50 },
  {
    titulo: "Estado",
    valor: (s) => (s.activo ? "Activo" : "Inactivo"),
    ancho: 10,
  },
];

function Administrar({ onCambio }: { onCambio: () => void }) {
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState("");
  const [activo, setActivo] = useState("");
  const [datos, setDatos] = useState<Servicio[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [editar, setEditar] = useState<Servicio | "nuevo" | null>(null);
  const [estado, setEstado] = useState<Servicio | null>(null);

  const query = () => new URLSearchParams({ q, tipo, activo }).toString();
  const cargar = useCallback(async () => {
    setDatos(await api(`/admin/servicios?${query()}`).then((r) => r.json()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tipo, activo]);
  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);
  useEffect(() => {
    api("/catalogos/areas")
      .then((r) => r.json())
      .then(setAreas);
  }, []);

  const cerrar = (cambio: boolean) => {
    setEditar(null);
    setEstado(null);
    if (cambio) {
      cargar();
      onCambio();
    }
  };

  return (
    <Seccion
      titulo={
        <span className="flex items-center gap-2">
          Servicios <Badge variant="secondary">{datos.length}</Badge>
        </span>
      }
      descripcion="Los cambios se reflejan en el catálogo y en el asistente virtual"
      acciones={
        <>
          <Button onClick={() => setEditar("nuevo")}>
            <PlusIcon /> Nuevo
          </Button>
          <BotonesExportar
            nombre="catalogo-servicios"
            titulo="Catálogo de servicios"
            columnas={COLUMNAS}
            obtener={() =>
              api(`/admin/servicios?${query()}`).then((r) => r.json())
            }
          />
        </>
      }
    >
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Buscar por nombre o descripción"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Seleccion value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
          {TIPOS_SERVICIO.map((t) => (
            <NativeSelectOption key={t} value={t}>
              {TIPO_LABEL[t]}
            </NativeSelectOption>
          ))}
        </Seleccion>
        <Seleccion value={activo} onChange={(e) => setActivo(e.target.value)}>
          <NativeSelectOption value="">Activos e inactivos</NativeSelectOption>
          <NativeSelectOption value="1">Solo activos</NativeSelectOption>
          <NativeSelectOption value="0">Solo inactivos</NativeSelectOption>
        </Seleccion>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Servicio</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-center">Plazo</TableHead>
              <TableHead>Atiende / Área</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.length === 0 && (
              <FilaVacia
                columnas={6}
                titulo="No hay servicios con esos filtros"
                texto="Registra el primero con el botón Nuevo."
              />
            )}
            {datos.map((s) => (
              <TableRow key={s.id} className={s.activo ? "" : "opacity-60"}>
                <TableCell className="max-w-72">
                  <DosLineas
                    principal={s.nombre}
                    secundario={`${s.requisitos.length} requisito${s.requisitos.length === 1 ? "" : "s"} · prioridad ${PRIORIDAD_LABEL[s.prioridad].toLowerCase()}`}
                  />
                </TableCell>
                <TableCell>
                  <Estado tono={TONO_TIPO[s.tipo]}>{TIPO_LABEL[s.tipo]}</Estado>
                </TableCell>
                <TableCell className="text-center tabular-nums">
                  {s.plazo_dias} d
                </TableCell>
                <TableCell>
                  <DosLineas principal={s.instancia} secundario={s.area} />
                </TableCell>
                <TableCell>
                  <Estado tono={s.activo ? "ok" : "neutro"}>
                    {s.activo ? "Activo" : "Inactivo"}
                  </Estado>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditar(s)}
                    >
                      <PencilIcon /> Editar
                    </Button>
                    <Button
                      variant={s.activo ? "destructive" : "outline"}
                      size="sm"
                      onClick={() => setEstado(s)}
                    >
                      {s.activo ? "Desactivar" : "Reactivar"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editar && (
        <EditarServicio
          s={editar === "nuevo" ? null : editar}
          areas={areas}
          onCerrar={cerrar}
        />
      )}
      {estado && <EstadoServicio s={estado} onCerrar={cerrar} />}
    </Seccion>
  );
}

function EditarServicio({
  s,
  areas,
  onCerrar,
}: {
  s: Servicio | null;
  areas: Area[];
  onCerrar: (cambio: boolean) => void;
}) {
  const [f, setF] = useState({
    nombre: s?.nombre ?? "",
    descripcion: s?.descripcion ?? "",
    requisitos: (s?.requisitos ?? []).join("\n"),
    plazo_dias: String(s?.plazo_dias ?? 15),
    tipo: s?.tipo ?? "SOLICITUD",
    instancia: s?.instancia ?? "UGEL",
    prioridad: s?.prioridad ?? "MEDIA",
    area_id: String(s?.area_id ?? ""),
  });
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const campo =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  const guardar = async () => {
    setError("");
    setCampos({});
    setOcupado(true);
    const r = await api(s ? `/admin/servicios/${s.id}` : "/admin/servicios", {
      method: s ? "PATCH" : "POST",
      body: JSON.stringify({
        ...f,
        plazo_dias: Number(f.plazo_dias),
        area_id: Number(f.area_id),
      }),
    });
    setOcupado(false);
    if (r.ok) {
      avisar.exito(s ? "Servicio actualizado" : "Servicio registrado", f.nombre);
      onCerrar(true);
      return;
    }
    const j = (await r.clone().json().catch(() => ({}))) as {
      campos?: Record<string, string>;
    };
    if (j.campos) setCampos(j.campos);
    else setError(await errorDe(r, "No se pudo guardar"));
  };

  // El área actual puede estar inactiva: se muestra igual para no perderla al editar.
  const opcionesArea =
    s?.area_id && !areas.some((a) => a.id === s.area_id)
      ? [...areas, { id: s.area_id, nombre: `${s.area} (inactiva)`, activo: 0 }]
      : areas;

  return (
    <Modal
      ancho="sm:max-w-2xl"
      titulo={s ? "Editar servicio" : "Nuevo servicio"}
      descripcion={s?.nombre}
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button disabled={ocupado} onClick={guardar}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Nombre" error={campos.nombre} className="sm:col-span-2">
          <Input value={f.nombre} onChange={campo("nombre")} />
        </Campo>
        <Campo
          label="Descripción"
          error={campos.descripcion}
          className="sm:col-span-2"
        >
          <Textarea
            rows={2}
            value={f.descripcion}
            onChange={campo("descripcion")}
          />
        </Campo>
        <Campo label="Tipo" error={campos.tipo}>
          <Seleccion value={f.tipo} onChange={campo("tipo")}>
            {TIPOS_SERVICIO.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {TIPO_LABEL[t]}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo label="Plazo (días hábiles)" error={campos.plazo_dias}>
          <Input
            type="number"
            min={1}
            max={90}
            value={f.plazo_dias}
            onChange={campo("plazo_dias")}
          />
        </Campo>
        <Campo label="Atiende" error={campos.instancia}>
          <Seleccion value={f.instancia} onChange={campo("instancia")}>
            <NativeSelectOption value="UGEL">UGEL</NativeSelectOption>
            <NativeSelectOption value="DREA">DREA</NativeSelectOption>
          </Seleccion>
        </Campo>
        <Campo label="Prioridad por defecto" error={campos.prioridad}>
          <Seleccion value={f.prioridad} onChange={campo("prioridad")}>
            {PRIORIDADES.map((p) => (
              <NativeSelectOption key={p} value={p}>
                {PRIORIDAD_LABEL[p]}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo
          label="Área responsable"
          error={campos.area_id}
          className="sm:col-span-2"
        >
          <Seleccion value={f.area_id} onChange={campo("area_id")}>
            <NativeSelectOption value="">Selecciona…</NativeSelectOption>
            {opcionesArea.map((a) => (
              <NativeSelectOption key={a.id} value={a.id}>
                {a.nombre}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo
          label="Requisitos (uno por línea)"
          error={campos.requisitos}
          className="sm:col-span-2"
        >
          <Textarea
            rows={5}
            value={f.requisitos}
            onChange={campo("requisitos")}
            placeholder={"Copia de DNI\nSolicitud dirigida al director"}
          />
        </Campo>
      </div>
      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </Modal>
  );
}

function EstadoServicio({
  s,
  onCerrar,
}: {
  s: Servicio;
  onCerrar: (cambio: boolean) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const accion = s.activo ? "desactivar" : "reactivar";
  const enviar = async () => {
    const r = await api(`/admin/servicios/${s.id}/${accion}`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    if (r.ok) {
      avisar.exito(
        s.activo ? "Servicio desactivado" : "Servicio reactivado",
        s.nombre,
      );
      onCerrar(true);
    } else setError(await errorDe(r));
  };
  return (
    <Modal
      titulo={`${s.activo ? "Desactivar" : "Reactivar"} ${s.nombre}`}
      descripcion={
        s.activo
          ? "Dejará de aparecer en el catálogo y no admitirá solicitudes nuevas. Las registradas no cambian."
          : "Volverá a aparecer en el catálogo."
      }
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button
            variant={s.activo ? "destructive" : "default"}
            disabled={motivo.trim().length < 5}
            onClick={enviar}
          >
            {s.activo ? "Desactivar" : "Reactivar"}
          </Button>
        </>
      }
    >
      <Campo label="Motivo">
        <Textarea
          rows={3}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Mínimo 5 caracteres"
        />
      </Campo>
      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </Modal>
  );
}
