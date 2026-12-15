import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CopyIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import type { Ugel } from "../lib/tipos";
import { PantallaAcceso } from "./Login";
import { Campo, Seleccion } from "./comun";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

const VACIO = {
  nombres: "",
  dni: "",
  email: "",
  celular: "",
  cargo: "DIRECTOR",
  ugel_id: "",
  codigo_modular: "",
  nombre_institucion: "",
  motivo: "",
};

const CARGOS = [
  ["DIRECTOR", "Director(a) de I.E."],
  ["DOCENTE", "Docente de I.E."],
  ["ESPECIALISTA", "Especialista"],
  ["UGEL", "Funcionario UGEL"],
  ["DREA", "Funcionario DREA"],
] as const;

/** Spec 01, HU-01.1: formulario público de solicitud de acceso. */
export function SolicitarAcceso({ onVolver }: { onVolver: () => void }) {
  const [f, setF] = useState(VACIO);
  const [ugels, setUgels] = useState<Ugel[]>([]);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/publico/ugel")
      .then((r) => r.json())
      .then(setUgels)
      .catch(() => setUgels([]));
  }, []);

  const set =
    (k: keyof typeof VACIO) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    setCampos({});
    try {
      const r = await fetch("/api/publico/solicitudes-acceso", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, ugel_id: Number(f.ugel_id) }),
      });
      const data = await r.json();
      if (r.ok) setCodigo(data.codigo);
      else {
        setError(data.error ?? "No se pudo enviar");
        setCampos(data.campos ?? {});
      }
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  if (codigo)
    return (
      <PantallaAcceso>
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CircleCheckIcon className="size-7" />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">
              Solicitud enviada
            </h2>
            <p className="text-sm text-muted-foreground">
              Guarda tu código de seguimiento
            </p>
          </div>
          <button
            className="flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-3 font-mono text-lg font-semibold tracking-wide hover:bg-muted"
            onClick={() =>
              navigator.clipboard
                .writeText(codigo)
                .then(() => avisar.exito("Código copiado", codigo))
            }
          >
            {codigo} <CopyIcon className="size-4 text-muted-foreground" />
          </button>
          <p className="text-sm text-muted-foreground">
            Un responsable de la DREA o de tu UGEL revisará tus datos. Cuando la
            aprueben, entra con Google o usa “Activar mi cuenta” con el mismo
            correo.
          </p>
          <Button className="w-full" onClick={onVolver}>
            Volver al inicio
          </Button>
        </div>
      </PantallaAcceso>
    );

  const conInstitucion = f.cargo === "DIRECTOR" || f.cargo === "DOCENTE";

  return (
    <PantallaAcceso ancho="max-w-xl">
      <div className="mb-6 flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Solicitar acceso
        </h2>
        <p className="text-sm text-muted-foreground">
          Completa tus datos. Tu cuenta se habilitará cuando un responsable la
          apruebe.
        </p>
      </div>
      <form onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
        <Campo
          label="Nombres y apellidos"
          error={campos.nombres}
          className="sm:col-span-2"
        >
          <Input value={f.nombres} onChange={set("nombres")} required />
        </Campo>
        <Campo label="DNI" error={campos.dni}>
          <Input
            inputMode="numeric"
            maxLength={8}
            value={f.dni}
            onChange={set("dni")}
            required
          />
        </Campo>
        <Campo label="Celular (opcional)" error={campos.celular}>
          <Input
            inputMode="numeric"
            maxLength={9}
            value={f.celular}
            onChange={set("celular")}
          />
        </Campo>
        <Campo label="Correo" error={campos.email} className="sm:col-span-2">
          <Input
            type="email"
            value={f.email}
            onChange={set("email")}
            required
          />
        </Campo>
        <Campo label="Cargo" error={campos.cargo}>
          <Seleccion value={f.cargo} onChange={set("cargo")}>
            {CARGOS.map(([v, t]) => (
              <NativeSelectOption key={v} value={v}>
                {t}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo label="UGEL" error={campos.ugel_id}>
          <Seleccion value={f.ugel_id} onChange={set("ugel_id")} required>
            <NativeSelectOption value="">Selecciona…</NativeSelectOption>
            {ugels.map((u) => (
              <NativeSelectOption key={u.id} value={u.id}>
                {u.nombre}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        {conInstitucion && (
          <>
            <Campo label="Código modular" error={campos.codigo_modular}>
              <Input
                inputMode="numeric"
                maxLength={7}
                value={f.codigo_modular}
                onChange={set("codigo_modular")}
                required
              />
            </Campo>
            <Campo
              label="Institución educativa"
              error={campos.nombre_institucion}
            >
              <Input
                value={f.nombre_institucion}
                onChange={set("nombre_institucion")}
                required
              />
            </Campo>
          </>
        )}
        <Campo
          label="Motivo (opcional)"
          error={campos.motivo}
          className="sm:col-span-2"
        >
          <Textarea
            maxLength={500}
            rows={3}
            value={f.motivo}
            onChange={set("motivo")}
          />
        </Campo>
        {error && (
          <Alert variant="destructive" className="sm:col-span-2">
            <CircleAlertIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button size="lg" className="sm:col-span-2" disabled={enviando}>
          {enviando && <Spinner />}
          {enviando ? "Enviando…" : "Enviar solicitud"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="sm:col-span-2"
          onClick={onVolver}
        >
          <ArrowLeftIcon /> Volver a ingresar
        </Button>
      </form>
    </PantallaAcceso>
  );
}
