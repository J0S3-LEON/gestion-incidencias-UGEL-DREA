import { useCallback, useEffect, useState } from "react";
import { CircleAlertIcon, PencilIcon, SearchIcon } from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import {
  ROL_LABEL,
  ROLES,
  rolConInstitucion,
  rolesAsignables,
  type Institucion,
  type Rol,
  type Ugel,
  type Usuario,
  type UsuarioAdmin,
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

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

const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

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

  return (
    <Seccion
      titulo={
        <span className="flex items-center gap-2">
          Usuarios <Badge variant="secondary">{total}</Badge>
        </span>
      }
      descripcion={
        yo.rol === "UGEL" ? "Usuarios de tu UGEL" : "Usuarios de toda la región"
      }
      acciones={
        <BotonesExportar
          nombre="usuarios"
          titulo="Usuarios del sistema"
          columnas={COLUMNAS}
          obtener={() =>
            api(`/admin/usuarios/exportar?${query()}`).then((r) => r.json())
          }
        />
      }
    >
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Buscar por nombre o correo"
            value={q}
            onChange={filtro(setQ)}
          />
        </div>
        <Seleccion value={rol} onChange={filtro(setRol)}>
          <NativeSelectOption value="">Todos los roles</NativeSelectOption>
          {ROLES.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {ROL_LABEL[r]}
            </NativeSelectOption>
          ))}
        </Seleccion>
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
        <Seleccion value={activo} onChange={filtro(setActivo)}>
          <NativeSelectOption value="">Activos e inactivos</NativeSelectOption>
          <NativeSelectOption value="1">Solo activos</NativeSelectOption>
          <NativeSelectOption value="0">Solo inactivos</NativeSelectOption>
        </Seleccion>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>UGEL / Institución</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.length === 0 && (
              <FilaVacia
                columnas={5}
                titulo="Sin resultados"
                texto="Prueba con otros filtros."
              />
            )}
            {datos.map((u) => (
              <TableRow key={u.id} className={u.activo ? "" : "opacity-60"}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="size-8">
                      <AvatarFallback className="bg-primary/10 text-xs text-primary">
                        {iniciales(u.nombres)}
                      </AvatarFallback>
                    </Avatar>
                    <DosLineas
                      principal={u.nombres}
                      secundario={
                        <>
                          {u.email}
                          {!u.vinculado && " · aún no ingresa"}
                        </>
                      }
                    />
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{ROL_LABEL[u.rol]}</Badge>
                </TableCell>
                <TableCell>
                  <DosLineas
                    principal={u.ugel ?? "Regional"}
                    secundario={u.institucion}
                  />
                </TableCell>
                <TableCell>
                  <Estado tono={u.activo ? "ok" : "neutro"}>
                    {u.activo ? "Activo" : "Inactivo"}
                  </Estado>
                </TableCell>
                <TableCell className="text-right">
                  {u.gestionable ? (
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditar(u)}
                      >
                        <PencilIcon /> Editar
                      </Button>
                      <Button
                        variant={u.activo ? "destructive" : "outline"}
                        size="sm"
                        onClick={() => setEstado(u)}
                      >
                        {u.activo ? "Desactivar" : "Reactivar"}
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {u.id === yo.id ? "Tu cuenta" : "—"}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Paginacion pagina={pagina} total={total} onCambiar={setPagina} />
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
    </Seccion>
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
    if (r.ok) {
      avisar.exito("Usuario actualizado", u.nombres);
      onCerrar(true);
    } else setError(await errorDe(r, "No se pudo guardar"));
  };

  const sinUgel = rol === "ADMIN" || rol === "DREA";
  return (
    <Modal
      titulo={`Editar a ${u.nombres}`}
      descripcion={u.email}
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar cambios</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Rol">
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
              onChange={(e) => {
                setUgelId(e.target.value);
                setIeId("");
              }}
              disabled={yo.rol === "UGEL"}
            >
              {ugels.map((g) => (
                <NativeSelectOption key={g.id} value={g.id}>
                  {g.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        )}
        {rolConInstitucion(rol) && (
          <Campo label="Institución" className="sm:col-span-2">
            <Seleccion value={ieId} onChange={(e) => setIeId(e.target.value)}>
              <NativeSelectOption value="">Selecciona…</NativeSelectOption>
              {ies.map((i) => (
                <NativeSelectOption key={i.id} value={i.id}>
                  {i.codigo_modular} · {i.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        )}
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
    if (r.ok) {
      avisar.exito(
        u.activo ? "Usuario desactivado" : "Usuario reactivado",
        u.nombres,
      );
      onCerrar(true);
    } else setError(await errorDe(r));
  };
  return (
    <Modal
      titulo={`${u.activo ? "Desactivar" : "Reactivar"} a ${u.nombres}`}
      descripcion={
        u.activo
          ? "Perderá el acceso de inmediato. Podrás reactivarlo después."
          : "Recuperará el acceso con su rol actual."
      }
      onCerrar={() => onCerrar(false)}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar(false)}>
            Cancelar
          </Button>
          <Button
            variant={u.activo ? "destructive" : "default"}
            disabled={motivo.trim().length < 5}
            onClick={enviar}
          >
            {u.activo ? "Desactivar" : "Reactivar"}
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
