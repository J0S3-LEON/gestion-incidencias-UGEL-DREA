import { useCallback, useEffect, useRef, useState } from "react";
import {
  EyeIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ImageIcon,
  PaperclipIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import { formatoFechaHora } from "../lib/plazos";
import { errorDe } from "./comun";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";

interface Evidencia {
  id: number;
  nombre: string;
  mime: string;
  bytes: number;
  descripcion: string | null;
  subido_por_nombre: string;
  creado_en: string;
  puede_eliminar: boolean;
}

const ACEPTA = ".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx";
const MAX_BYTES = 10 * 1024 * 1024;

export const tamano = (b: number) =>
  b < 1024
    ? `${b} B`
    : b < 1024 ** 2
      ? `${(b / 1024).toFixed(0)} KB`
      : `${(b / 1024 ** 2).toFixed(1)} MB`;

const icono = (mime: string) =>
  mime.startsWith("image/")
    ? ImageIcon
    : mime === "application/pdf"
      ? FileTextIcon
      : mime.includes("spreadsheet")
        ? FileSpreadsheetIcon
        : FileIcon;

/** Evidencias de una solicitud o actividad (spec 08). */
export function Evidencias({
  destino,
  onCambio,
}: {
  destino: { solicitud_id: number } | { actividad_id: number };
  onCambio?: () => void;
}) {
  const query =
    "solicitud_id" in destino
      ? `solicitud_id=${destino.solicitud_id}`
      : `actividad_id=${destino.actividad_id}`;
  const [datos, setDatos] = useState<Evidencia[] | null>(null);
  const [puedeSubir, setPuedeSubir] = useState(false);
  const [subiendo, setSubiendo] = useState<string[]>([]);
  const [descripcion, setDescripcion] = useState("");
  const [arrastrando, setArrastrando] = useState(false);
  const [miniaturas, setMiniaturas] = useState<Record<number, string>>({});
  const input = useRef<HTMLInputElement>(null);
  const urlsCreadas = useRef<string[]>([]);

  const cargar = useCallback(async () => {
    const r = await api(`/evidencias?${query}`);
    if (!r.ok) return setDatos([]);
    const j = (await r.json()) as { datos: Evidencia[]; puede_subir: boolean };
    setDatos(j.datos);
    setPuedeSubir(j.puede_subir);
  }, [query]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  // Miniaturas de imágenes: se piden con el token y se muestran como blob.
  useEffect(() => {
    let vivo = true;
    for (const e of datos ?? [])
      if (
        e.mime.startsWith("image/") &&
        e.bytes < 3 * 1024 * 1024 &&
        !miniaturas[e.id]
      )
        api(`/evidencias/${e.id}/archivo`)
          .then((r) => (r.ok ? r.blob() : null))
          .then((b) => {
            if (!b || !vivo) return;
            const url = URL.createObjectURL(b);
            urlsCreadas.current.push(url);
            setMiniaturas((m) => ({ ...m, [e.id]: url }));
          });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos]);
  // Las URL de las miniaturas se liberan solo al cerrar el panel.
  useEffect(
    () => () => urlsCreadas.current.forEach((u) => URL.revokeObjectURL(u)),
    [],
  );

  const subir = async (archivos: FileList | File[]) => {
    const lista = [...archivos];
    for (const f of lista) {
      if (f.size > MAX_BYTES) {
        avisar.error(`${f.name} supera los 10 MB`);
        continue;
      }
      setSubiendo((s) => [...s, f.name]);
      const form = new FormData();
      const [k, v] = query.split("=");
      form.set(k, v);
      form.set("archivo", f);
      if (descripcion.trim()) form.set("descripcion", descripcion.trim());
      const r = await api("/evidencias", { method: "POST", body: form });
      setSubiendo((s) => s.filter((n) => n !== f.name));
      if (r.ok) avisar.exito("Evidencia adjuntada", f.name);
      else avisar.error(`No se pudo subir ${f.name}`, await errorDe(r));
    }
    setDescripcion("");
    if (input.current) input.current.value = "";
    await cargar();
    onCambio?.();
  };

  const ver = async (e: Evidencia) => {
    // Se abre la pestaña antes del await para que el navegador no la bloquee como ventana emergente.
    const ventana = window.open("", "_blank");
    const r = await api(`/evidencias/${e.id}/archivo`);
    if (!r.ok) {
      ventana?.close();
      return avisar.error("No se pudo abrir", await errorDe(r));
    }
    const url = URL.createObjectURL(await r.blob());
    const enLinea = e.mime.startsWith("image/") || e.mime === "application/pdf";
    if (enLinea && ventana) ventana.location.href = url;
    else {
      ventana?.close();
      const a = document.createElement("a");
      a.href = url;
      a.download = e.nombre;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const eliminar = async (e: Evidencia) => {
    const r = await api(`/evidencias/${e.id}`, { method: "DELETE" });
    if (r.ok) {
      avisar.exito("Evidencia eliminada", e.nombre);
      cargar();
      onCambio?.();
    } else avisar.error("No se pudo eliminar", await errorDe(r));
  };

  return (
    <div className="flex flex-col gap-3">
      <Separator />
      <h4 className="flex items-center gap-1.5 text-sm font-medium">
        <PaperclipIcon className="size-4" /> Evidencias
        {datos && datos.length > 0 && (
          <span className="font-normal text-muted-foreground">
            ({datos.length})
          </span>
        )}
      </h4>

      {datos === null && <Spinner />}
      {datos?.length === 0 && !puedeSubir && (
        <p className="text-sm text-muted-foreground">
          Sin evidencias adjuntas.
        </p>
      )}

      {datos && datos.length > 0 && (
        <ul className="flex flex-col gap-2">
          {datos.map((e) => {
            const Icono = icono(e.mime);
            return (
              <li
                key={e.id}
                className="flex items-center gap-3 rounded-md border p-2 text-sm"
              >
                {miniaturas[e.id] ? (
                  <img
                    src={miniaturas[e.id]}
                    alt=""
                    className="size-10 shrink-0 rounded object-cover"
                  />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded bg-muted">
                    <Icono className="size-5 text-muted-foreground" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{e.nombre}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {tamano(e.bytes)} · {e.subido_por_nombre} ·{" "}
                    {formatoFechaHora(e.creado_en)}
                    {e.descripcion && ` · ${e.descripcion}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Ver ${e.nombre}`}
                  onClick={() => ver(e)}
                >
                  <EyeIcon />
                </Button>
                {e.puede_eliminar && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${e.nombre}`}
                    onClick={() => eliminar(e)}
                  >
                    <Trash2Icon />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {puedeSubir && (
        <div className="flex flex-col gap-2">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastrando(false);
              if (e.dataTransfer.files.length) subir(e.dataTransfer.files);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-5 text-center text-sm text-muted-foreground transition-colors hover:bg-muted/40",
              arrastrando && "border-primary bg-primary/5",
            )}
          >
            {subiendo.length ? (
              <>
                <Spinner />
                Subiendo {subiendo.join(", ")}…
              </>
            ) : (
              <>
                <UploadCloudIcon className="size-6" />
                <span>
                  <span className="font-medium text-foreground">
                    Elige archivos
                  </span>{" "}
                  o arrástralos aquí
                </span>
                <span className="text-xs">
                  PDF, imágenes, Word o Excel · máx. 10 MB c/u
                </span>
              </>
            )}
            <input
              ref={input}
              type="file"
              multiple
              accept={ACEPTA}
              className="sr-only"
              disabled={subiendo.length > 0}
              onChange={(e) => e.target.files?.length && subir(e.target.files)}
            />
          </label>
          <Input
            placeholder="Descripción opcional para los archivos que subas (ej.: Acta de visita firmada)"
            maxLength={300}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
