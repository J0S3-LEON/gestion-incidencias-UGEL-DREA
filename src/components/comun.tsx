/** Piezas reutilizadas por las pantallas, construidas sobre shadcn/ui. */
import type { ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, InboxIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { TableCell, TableRow } from "@/components/ui/table";

export type Tono = "pendiente" | "ok" | "error" | "neutro" | "info";

const TONOS: Record<Tono, string> = {
  pendiente:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  error: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  neutro: "bg-muted text-muted-foreground",
  info: "bg-primary/10 text-primary",
};

/** Insignia de estado con color semántico. */
export function Estado({ tono, children }: { tono: Tono; children: ReactNode }) {
  return (
    <Badge variant="secondary" className={cn("border-0", TONOS[tono])}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {children}
    </Badge>
  );
}

/** Tarjeta de sección con título, descripción y acciones a la derecha. */
export function Seccion({
  titulo,
  descripcion,
  acciones,
  children,
  className,
}: {
  titulo: ReactNode;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
        {descripcion && <CardDescription>{descripcion}</CardDescription>}
        {acciones && (
          <CardAction className="flex flex-wrap gap-2">{acciones}</CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

/** Diálogo modal siempre abierto: se monta para mostrarlo y se desmonta al cerrar. */
export function Modal({
  titulo,
  descripcion,
  children,
  pie,
  onCerrar,
  ancho = "sm:max-w-lg",
}: {
  titulo: ReactNode;
  descripcion?: ReactNode;
  children?: ReactNode;
  pie?: ReactNode;
  onCerrar: () => void;
  ancho?: string;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto", ancho)}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>
        {children}
        {pie && <DialogFooter>{pie}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/** Campo de formulario: etiqueta, control y mensaje de error. */
export function Campo({
  label,
  error,
  children,
  className,
}: {
  label: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Field data-invalid={!!error || undefined} className={className}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

/** Select nativo a todo el ancho (mantiene onChange y valores vacíos). */
export function Seleccion(props: React.ComponentProps<typeof NativeSelect>) {
  return <NativeSelect {...props} className={cn("w-full", props.className)} />;
}

export function Paginacion({
  pagina,
  total,
  porPagina = 20,
  onCambiar,
}: {
  pagina: number;
  total: number;
  porPagina?: number;
  onCambiar: (p: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (total === 0) return null;
  const desde = (pagina - 1) * porPagina + 1;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>
        {desde}–{Math.min(total, pagina * porPagina)} de {total}
      </span>
      {paginas > 1 && (
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={pagina <= 1}
            onClick={() => onCambiar(pagina - 1)}
          >
            <ChevronLeftIcon /> Anterior
          </Button>
          <span className="px-2 tabular-nums">
            {pagina} / {paginas}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pagina >= paginas}
            onClick={() => onCambiar(pagina + 1)}
          >
            Siguiente <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  );
}

/** Fila de tabla vacía con mensaje. */
export function FilaVacia({
  columnas,
  titulo,
  texto,
}: {
  columnas: number;
  titulo: string;
  texto?: string;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columnas}>
        <Empty className="py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <InboxIcon />
            </EmptyMedia>
            <EmptyTitle>{titulo}</EmptyTitle>
            {texto && <EmptyDescription>{texto}</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      </TableCell>
    </TableRow>
  );
}

/** Texto principal con una línea secundaria debajo (celdas de tabla). */
export function DosLineas({
  principal,
  secundario,
}: {
  principal: ReactNode;
  secundario?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="font-medium">{principal}</span>
      {secundario && (
        <span className="truncate text-xs text-muted-foreground">
          {secundario}
        </span>
      )}
    </div>
  );
}

/** Lee el mensaje de error de una respuesta de la API, con el detalle por campo. */
export async function errorDe(r: Response, defecto = "No se pudo completar") {
  const j = (await r.json().catch(() => ({}))) as {
    error?: string;
    campos?: Record<string, string>;
  };
  const campos = j.campos ? Object.values(j.campos).join(" · ") : "";
  return [j.error ?? defecto, campos].filter(Boolean).join(": ");
}
