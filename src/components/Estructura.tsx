import { useCallback, useEffect, useState } from "react";
import {
  Building2Icon,
  CircleAlertIcon,
  FileUpIcon,
  LayersIcon,
  MapIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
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
} from "./comun";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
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

const BASE = "/admin/estructura";

function AlertaError({ error }: { error: string }) {
  if (!error) return null;
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );
}

/** Spec 03: estructura institucional. El usuario UGEL solo ve sus instituciones. */
export function Estructura({ yo }: { yo: Usuario }) {
  const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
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

  if (!regional) return <Instituciones yo={yo} ugels={ugels} />;

  return (
    <Tabs defaultValue="instituciones" className="gap-4">
      <TabsList>
        <TabsTrigger value="instituciones">
          <Building2Icon /> Instituciones
        </TabsTrigger>
        <TabsTrigger value="ugel">
          <MapIcon /> UGEL
        </TabsTrigger>
        <TabsTrigger value="areas">
          <LayersIcon /> Áreas
        </TabsTrigger>
      </TabsList>
      <TabsContent value="instituciones">
        <Instituciones yo={yo} ugels={ugels} />
      </TabsContent>
      <TabsContent value="ugel">
        <Ugels onCambio={cargarUgels} />
      </TabsContent>
      <TabsContent value="areas">
        <Areas />
      </TabsContent>
    </Tabs>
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
  const cerrar = (c: boolean) => {
    setEditar(null);
    setEstado(null);
    setImportar(false);
    if (c) cargar();
  };

  return (
    <Seccion
      titulo={
        <span className="flex items-center gap-2">
          Instituciones educativas <Badge variant="secondary">{total}</Badge>
        </span>
      }
      descripcion={
        yo.rol === "UGEL"
          ? "Padrón de instituciones de tu UGEL"
          : "Padrón de instituciones de la región"
      }
      acciones={
        <>
          <Button onClick={() => setEditar("nueva")}>
            <PlusIcon /> Nueva
          </Button>
          <Button variant="outline" onClick={() => setImportar(true)}>
            <FileUpIcon /> Importar CSV
          </Button>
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
        </>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Buscar por nombre o código modular"
            value={q}
            onChange={filtro(setQ)}
          />
        </div>
        {yo.rol !== "UGEL" && (
          <Seleccion value={ugelId} onChange={filtro(setUgelId)}>
            <NativeSelectOption value="">Todas las UGEL</NativeSelectOption>
            {ugels.map((u) => (
              <NativeSelectOption key={u.id} value={u.id}>
                {u.nombre}
              </NativeSelectOption>
            ))}
          </Seleccion>
        )}
        <Seleccion value={nivel} onChange={filtro(setNivel)}>
          <NativeSelectOption value="">Todos los niveles</NativeSelectOption>
          {NIVELES.map((n) => (
            <NativeSelectOption key={n}>{n}</NativeSelectOption>
          ))}
        </Seleccion>
        <Seleccion value={activo} onChange={filtro(setActivo)}>
          <NativeSelectOption value="">Activas e inactivas</NativeSelectOption>
          <NativeSelectOption value="1">Solo activas</NativeSelectOption>
          <NativeSelectOption value="0">Solo inactivas</NativeSelectOption>
        </Seleccion>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Institución</TableHead>
              <TableHead>Nivel</TableHead>
              <TableHead>UGEL / Distrito</TableHead>
              <TableHead className="text-center">Usuarios</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.length === 0 && (
              <FilaVacia
                columnas={6}
                titulo="No hay instituciones con esos filtros"
                texto="Registra una nueva o importa el padrón desde un CSV."
              />
            )}
            {datos.map((i) => (
              <TableRow key={i.id} className={i.activo ? "" : "opacity-60"}>
                <TableCell>
                  <DosLineas
                    principal={i.nombre}
                    secundario={i.codigo_modular}
                  />
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{i.nivel}</Badge>
                </TableCell>
                <TableCell>
                  <DosLineas principal={i.ugel} secundario={i.distrito} />
                </TableCell>
                <TableCell className="text-center tabular-nums">
                  {i.usuarios}
                </TableCell>
                <TableCell>
                  <Estado tono={i.activo ? "ok" : "neutro"}>
                    {i.activo ? "Activa" : "Inactiva"}
                  </Estado>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditar(i)}
                    >
                      <PencilIcon /> Editar
                    </Button>
                    <Button
                      variant={i.activo ? "destructive" : "outline"}
                      size="sm"
                      onClick={() => setEstado(i)}
                    >
                      {i.activo ? "Desactivar" : "Reactivar"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Paginacion pagina={pagina} total={total} onCambiar={setPagina} />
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
    </Seccion>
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
    if (r.ok) {
      avisar.exito(
        ie ? "Institución actualizada" : "Institución registrada",
        f.nombre,
      );
      onCerrar(true);
    } else setError(await errorDe(r, "No se pudo guardar"));
  };

  return (
    <Modal
      titulo={ie ? "Editar institución" : "Nueva institución educativa"}
      descripcion={ie?.nombre}
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Código modular">
          <Input
            inputMode="numeric"
            maxLength={7}
            value={f.codigo_modular}
            onChange={campo("codigo_modular")}
          />
        </Campo>
        <Campo label="Nivel">
          <Seleccion value={f.nivel} onChange={campo("nivel")}>
            {NIVELES.map((n) => (
              <NativeSelectOption key={n}>{n}</NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo label="Nombre" className="sm:col-span-2">
          <Input value={f.nombre} onChange={campo("nombre")} />
        </Campo>
        <Campo label="Distrito">
          <Input value={f.distrito} onChange={campo("distrito")} />
        </Campo>
        <Campo label="UGEL">
          <Seleccion
            value={f.ugel_id}
            onChange={campo("ugel_id")}
            disabled={yo.rol === "UGEL"}
          >
            {ugels.map((g) => (
              <NativeSelectOption key={g.id} value={g.id}>
                {g.nombre}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
      </div>
      <AlertaError error={error} />
    </Modal>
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
    if (r.ok) {
      avisar.exito(
        ie.activo ? "Institución desactivada" : "Institución reactivada",
        ie.nombre,
      );
      onCerrar(true);
    } else setError(await errorDe(r));
  };
  return (
    <Modal
      titulo={`${ie.activo ? "Desactivar" : "Reactivar"} ${ie.nombre}`}
      descripcion={
        ie.activo
          ? "Dejará de aparecer en las listas y no podrá asignarse a directores ni docentes."
          : "Volverá a estar disponible para asignar."
      }
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button
            variant={ie.activo ? "destructive" : "default"}
            disabled={motivo.trim().length < 5}
            onClick={enviar}
          >
            {ie.activo ? "Desactivar" : "Reactivar"}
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
      <AlertaError error={error} />
    </Modal>
  );
}

const LOTE = 500;
type ResultadoImportacion = {
  creadas: number;
  actualizadas: number;
  errores: { fila: number; error: string }[];
};

/** HU-03.5: lee el CSV en el navegador y lo envía en lotes de 500 filas. */
function ImportarCSV({
  yo,
  onCerrar,
}: {
  yo: Usuario;
  onCerrar: (c: boolean) => void;
}) {
  const [archivo, setArchivo] = useState("");
  const [filas, setFilas] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState("");
  const [progreso, setProgreso] = useState<number | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  const leer = async (a?: File) => {
    setError("");
    setResultado(null);
    if (!a) return;
    setArchivo(a.name);
    const datos = leerCSV(await a.text());
    const faltan = ["codigo_modular", "nombre", "nivel", "distrito"].filter(
      (k) => !(k in (datos[0] ?? {})),
    );
    if (!datos.length) setError("El archivo no tiene filas.");
    else if (faltan.length) setError(`Faltan columnas: ${faltan.join(", ")}`);
    setFilas(faltan.length ? [] : datos);
  };

  const importar = async () => {
    const total: ResultadoImportacion = {
      creadas: 0,
      actualizadas: 0,
      errores: [],
    };
    setProgreso(0);
    for (let i = 0; i < filas.length; i += LOTE) {
      const r = await api(`${BASE}/instituciones/importar`, {
        method: "POST",
        body: JSON.stringify({
          filas: filas.slice(i, i + LOTE),
          inicio: i + 2,
        }),
      });
      if (!r.ok) {
        setError(await errorDe(r));
        break;
      }
      const j = (await r.json()) as ResultadoImportacion;
      total.creadas += j.creadas;
      total.actualizadas += j.actualizadas;
      total.errores.push(...j.errores);
      setProgreso(Math.min(filas.length, i + LOTE));
    }
    setResultado(total);
    setProgreso(null);
    if (total.creadas + total.actualizadas > 0)
      avisar.exito(
        "Importación terminada",
        `${total.creadas} creadas y ${total.actualizadas} actualizadas` +
          (total.errores.length
            ? `, ${total.errores.length} filas con error.`
            : "."),
      );
  };

  const columnas = `codigo_modular, nombre, nivel, distrito${yo.rol === "UGEL" ? "" : ", ugel"}`;
  const ocupado = progreso !== null;

  return (
    <Modal
      titulo="Importar instituciones"
      descripcion="Si el código modular ya existe, se actualizan su nombre, nivel y distrito."
      onCerrar={() => !ocupado && onCerrar(!!resultado)}
      pie={
        <>
          <Button
            variant="outline"
            disabled={ocupado}
            onClick={() => onCerrar(!!resultado)}
          >
            {resultado ? "Cerrar" : "Cancelar"}
          </Button>
          {!resultado && (
            <Button disabled={!filas.length || ocupado} onClick={importar}>
              {ocupado && <Spinner />}
              {ocupado ? `Importando… ${progreso}/${filas.length}` : "Importar"}
            </Button>
          )}
        </>
      }
    >
      <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
        Columnas del CSV:{" "}
        <code className="rounded bg-background px-1 py-0.5 text-foreground">
          {columnas}
        </code>
        {yo.rol === "UGEL"
          ? ". Todas se registran en tu UGEL."
          : ". En ugel va el código, por ejemplo UGEL-HUAMANGA."}{" "}
        Se acepta coma o punto y coma.
      </div>
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition hover:border-primary/50 hover:bg-primary/5">
        <FileUpIcon className="size-8 text-muted-foreground" />
        <span className="text-sm font-medium">
          {archivo || "Haz clic para elegir un archivo .csv"}
        </span>
        {filas.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {filas.length} filas listas para importar
          </span>
        )}
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => leer(e.target.files?.[0])}
        />
      </label>
      {resultado && (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>
            {resultado.creadas} creadas · {resultado.actualizadas} actualizadas
            · {resultado.errores.length} con error
          </AlertTitle>
          {resultado.errores.length > 0 && (
            <AlertDescription>
              <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-4">
                {resultado.errores.slice(0, 100).map((e) => (
                  <li key={e.fila}>
                    Fila {e.fila}: {e.error}
                  </li>
                ))}
                {resultado.errores.length > 100 && (
                  <li>… y {resultado.errores.length - 100} más</li>
                )}
              </ul>
            </AlertDescription>
          )}
        </Alert>
      )}
      <AlertaError error={error} />
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// UGEL
// ---------------------------------------------------------------------------
function Ugels({ onCambio }: { onCambio: () => void }) {
  const [datos, setDatos] = useState<UgelAdmin[]>([]);
  const [editar, setEditar] = useState<UgelAdmin | "nueva" | null>(null);
  const cargar = useCallback(
    () =>
      api(`${BASE}/ugel`)
        .then((r) => r.json())
        .then(setDatos),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <Seccion
      titulo={
        <span className="flex items-center gap-2">
          UGEL <Badge variant="secondary">{datos.length}</Badge>
        </span>
      }
      descripcion="Unidades de Gestión Educativa Local de la región"
      acciones={
        <Button onClick={() => setEditar("nueva")}>
          <PlusIcon /> Nueva
        </Button>
      }
    >
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>UGEL</TableHead>
              <TableHead>Provincia</TableHead>
              <TableHead className="text-center">II.EE. activas</TableHead>
              <TableHead className="text-center">Usuarios activos</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.map((g) => (
              <TableRow key={g.id}>
                <TableCell>
                  <DosLineas principal={g.nombre} secundario={g.codigo} />
                </TableCell>
                <TableCell>{g.provincia}</TableCell>
                <TableCell className="text-center tabular-nums">
                  {g.instituciones}
                </TableCell>
                <TableCell className="text-center tabular-nums">
                  {g.usuarios}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditar(g)}
                  >
                    <PencilIcon /> Editar
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
    </Seccion>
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
    if (r.ok) {
      avisar.exito(g ? "UGEL actualizada" : "UGEL registrada", f.nombre);
      onCerrar(true);
    } else setError(await errorDe(r, "No se pudo guardar"));
  };
  return (
    <Modal
      titulo={g ? `Editar ${g.nombre}` : "Nueva UGEL"}
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Código">
          <Input
            value={f.codigo}
            onChange={(e) => setF({ ...f, codigo: e.target.value })}
          />
        </Campo>
        <Campo label="Provincia">
          <Input
            value={f.provincia}
            onChange={(e) => setF({ ...f, provincia: e.target.value })}
          />
        </Campo>
        <Campo label="Nombre" className="sm:col-span-2">
          <Input
            value={f.nombre}
            onChange={(e) => setF({ ...f, nombre: e.target.value })}
          />
        </Campo>
      </div>
      <AlertaError error={error} />
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Áreas
// ---------------------------------------------------------------------------
function Areas() {
  const [datos, setDatos] = useState<Area[]>([]);
  const [nueva, setNueva] = useState("");
  const [editando, setEditando] = useState<{
    id: number;
    nombre: string;
  } | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(
    () =>
      api(`${BASE}/areas`)
        .then((r) => r.json())
        .then(setDatos),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  const ejecutar = async (
    path: string,
    method: string,
    body: unknown,
    exito: string,
  ) => {
    setError("");
    const r = await api(`${BASE}/areas${path}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) {
      setError(await errorDe(r));
      return false;
    }
    avisar.exito(exito);
    await cargar();
    return true;
  };

  return (
    <Seccion
      titulo="Áreas responsables"
      descripcion="Oficinas de la DREA a las que se derivan las solicitudes"
    >
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await ejecutar("", "POST", { nombre: nueva }, "Área registrada"))
            setNueva("");
        }}
      >
        <Input
          placeholder="Nombre de la nueva área"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
        />
        <Button disabled={nueva.trim().length < 3}>
          <PlusIcon /> Agregar
        </Button>
      </form>
      <AlertaError error={error} />
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Área</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.map((a) => (
              <TableRow key={a.id} className={a.activo ? "" : "opacity-60"}>
                <TableCell className="font-medium">
                  {editando?.id === a.id ? (
                    <Input
                      autoFocus
                      value={editando.nombre}
                      onChange={(e) =>
                        setEditando({ ...editando, nombre: e.target.value })
                      }
                    />
                  ) : (
                    a.nombre
                  )}
                </TableCell>
                <TableCell>
                  <Estado tono={a.activo ? "ok" : "neutro"}>
                    {a.activo ? "Activa" : "Inactiva"}
                  </Estado>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {editando?.id === a.id ? (
                      <>
                        <Button
                          size="sm"
                          onClick={async () => {
                            if (
                              await ejecutar(
                                `/${a.id}`,
                                "PATCH",
                                { nombre: editando.nombre },
                                "Área renombrada",
                              )
                            )
                              setEditando(null);
                          }}
                        >
                          Guardar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditando(null)}
                        >
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setEditando({ id: a.id, nombre: a.nombre })
                          }
                        >
                          <PencilIcon /> Renombrar
                        </Button>
                        <Button
                          size="sm"
                          variant={a.activo ? "destructive" : "outline"}
                          onClick={() =>
                            ejecutar(
                              `/${a.id}/${a.activo ? "desactivar" : "reactivar"}`,
                              "POST",
                              undefined,
                              a.activo ? "Área desactivada" : "Área reactivada",
                            )
                          }
                        >
                          {a.activo ? "Desactivar" : "Reactivar"}
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Seccion>
  );
}
