import { Suspense, lazy, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  type User,
} from "firebase/auth";
import {
  BarChart3Icon,
  Building2Icon,
  CalendarCheckIcon,
  ChevronsUpDownIcon,
  FileTextIcon,
  HomeIcon,
  ListChecksIcon,
  LandmarkIcon,
  LogInIcon,
  LogOutIcon,
  MailCheckIcon,
  MapPinIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { auth } from "./lib/firebase";
import { api } from "./lib/api";
import { ROL_LABEL, type Me, type Rol, type Usuario } from "./lib/tipos";
import { Login } from "./components/Login";
import { Chat } from "./components/Chat";
import type { VistaBandeja } from "./components/Solicitudes";
import { Notificaciones } from "./components/Notificaciones";
import { Seguimiento } from "./components/Seguimiento";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";

// Vistas cargadas bajo demanda: el bundle inicial solo trae el armazón y el inicio.
const perezosa = <
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  M extends Record<K, React.ComponentType<any>>,
  K extends keyof M,
>(
  cargar: () => Promise<M>,
  nombre: K,
) => lazy(() => cargar().then((m) => ({ default: m[nombre] })));
const SolicitudesAcceso = perezosa(
  () => import("./components/SolicitudesAcceso"),
  "SolicitudesAcceso",
);
const Usuarios = perezosa(() => import("./components/Usuarios"), "Usuarios");
const Estructura = perezosa(
  () => import("./components/Estructura"),
  "Estructura",
);
const Servicios = perezosa(() => import("./components/Servicios"), "Servicios");
const Solicitudes = perezosa(
  () => import("./components/Solicitudes"),
  "Solicitudes",
);
const Actividades = perezosa(
  () => import("./components/Actividades"),
  "Actividades",
);
const Reportes = perezosa(() => import("./components/Reportes"), "Reportes");

type Vista =
  | "inicio"
  | "solicitudes"
  | "actividades"
  | "reportes"
  | "servicios"
  | "acceso"
  | "usuarios"
  | "estructura";
/** Vistas del grupo General del menú; el resto va en Administración. */
const GENERALES: Vista[] = [
  "inicio",
  "solicitudes",
  "actividades",
  "reportes",
  "servicios",
];
const GESTORES: Rol[] = ["ADMIN", "DREA", "UGEL"];

const VISTAS: Record<
  Vista,
  {
    titulo: string;
    menu: string;
    sub: string;
    icono: LucideIcon;
    roles?: Rol[];
  }
> = {
  inicio: {
    titulo: "Inicio",
    menu: "Inicio",
    sub: "Resumen de tu cuenta y de los módulos del sistema",
    icono: HomeIcon,
  },
  solicitudes: {
    titulo: "Solicitudes e incidencias",
    menu: "Solicitudes",
    sub: "Registra pedidos, deriva y sigue su atención hasta el cierre",
    icono: FileTextIcon,
  },
  actividades: {
    titulo: "Actividades de supervisión",
    menu: "Actividades",
    sub: "Visitas, capacitaciones, reuniones y asistencias técnicas con sus compromisos",
    icono: CalendarCheckIcon,
  },
  reportes: {
    titulo: "Reportes e indicadores",
    menu: "Reportes",
    sub: "Atención en plazo, satisfacción y ejecución de actividades, exportables",
    icono: BarChart3Icon,
    roles: ["ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR"],
  },
  servicios: {
    titulo: "Catálogo de servicios",
    menu: "Servicios",
    sub: "Trámites que ofrece la DREA, con sus requisitos y plazos",
    icono: ListChecksIcon,
  },
  acceso: {
    titulo: "Solicitudes de acceso",
    menu: "Solicitudes de acceso",
    sub: "Revisa quién pide entrar al sistema y asígnale su rol",
    icono: LogInIcon,
    roles: GESTORES,
  },
  usuarios: {
    titulo: "Usuarios",
    menu: "Usuarios",
    sub: "Roles, ubicación y estado de las cuentas",
    icono: UsersIcon,
    roles: GESTORES,
  },
  estructura: {
    titulo: "Estructura institucional",
    menu: "Estructura",
    sub: "UGEL, instituciones educativas y áreas responsables",
    icono: Building2Icon,
    roles: GESTORES,
  },
};

/**
 * Lee el hash: `#vista`, `#solicitudes/ID` (abre una solicitud) o `#solicitudes?bandeja`
 * (abre la bandeja en una pestaña). Los enlaces de las notificaciones usan `#solicitudes/ID`.
 */
function leerHash(hash = location.hash) {
  const m = /^#?([a-z]+)(?:\/(\d+)|\?([a-z_]+))?/.exec(hash);
  const v = (m?.[1] ?? "") as Vista;
  return {
    vista: v in VISTAS ? v : ("inicio" as Vista),
    abrir: m?.[2] ? Number(m[2]) : null,
    bandeja: m?.[3] ?? null,
  };
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [vista, setVista] = useState<Vista>(() => leerHash().vista);
  const [abrir, setAbrir] = useState<number | null>(() => leerHash().abrir);
  const [bandeja, setBandeja] = useState<string | null>(
    () => leerHash().bandeja,
  );
  const [pendientes, setPendientes] = useState(0);
  const [chatAbierto, setChatAbierto] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    setMe(null);
    if (user)
      api("/me")
        .then((r) => r.json())
        .then(setMe)
        .catch(() => setMe(null));
  }, [user]);

  const u = me?.usuario;
  const gestor = !!u && GESTORES.includes(u.rol);

  // Solicitudes pendientes para el menú; se refresca al cambiar de vista.
  useEffect(() => {
    if (gestor)
      api("/admin/solicitudes-acceso?estado=PENDIENTE")
        .then((r) => r.json())
        .then((j) => setPendientes(j.total ?? 0))
        .catch(() => {});
  }, [gestor, vista]);

  const ir = (v: Vista, extra = "") => {
    const h = leerHash(`#${v}${extra}`);
    setVista(h.vista);
    setAbrir(h.abrir);
    setBandeja(h.bandeja);
    history.replaceState(null, "", v === "inicio" ? " " : `#${v}${extra}`);
    window.scrollTo(0, 0);
  };

  // Enlaces escritos a mano en la barra de direcciones.
  useEffect(() => {
    const alCambiar = () => {
      const h = leerHash();
      setVista(h.vista);
      setAbrir(h.abrir);
      setBandeja(h.bandeja);
    };
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  if (user === undefined || (user && !me))
    return (
      <div className="flex min-h-svh items-center justify-center gap-2 text-muted-foreground">
        <Spinner /> Cargando…
      </div>
    );
  if (!user) return <Login />;
  if (!u) return <SinAcceso user={user} />;

  const disponibles = (Object.keys(VISTAS) as Vista[]).filter(
    (v) => !VISTAS[v].roles || VISTAS[v].roles!.includes(u.rol),
  );
  const actual = disponibles.includes(vista) ? vista : "inicio";
  const V = VISTAS[actual];

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" onClick={() => ir("inicio")}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <LandmarkIcon className="size-4" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">DREA Ayacucho</span>
                  <span className="truncate text-xs opacity-70">
                    Servicios Educativos
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>General</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <ItemMenu
                  v="inicio"
                  actual={actual}
                  ir={ir}
                  icono={HomeIcon}
                  texto="Inicio"
                />
                <ItemMenu
                  v="solicitudes"
                  actual={actual}
                  ir={ir}
                  icono={FileTextIcon}
                  texto="Solicitudes"
                />
                <ItemMenu
                  v="actividades"
                  actual={actual}
                  ir={ir}
                  icono={CalendarCheckIcon}
                  texto="Actividades"
                />
                {disponibles.includes("reportes") && (
                  <ItemMenu
                    v="reportes"
                    actual={actual}
                    ir={ir}
                    icono={BarChart3Icon}
                    texto="Reportes"
                  />
                )}
                <ItemMenu
                  v="servicios"
                  actual={actual}
                  ir={ir}
                  icono={ListChecksIcon}
                  texto="Servicios"
                />
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Asistente virtual"
                    onClick={() => setChatAbierto(true)}
                  >
                    <MessageCircleIcon />
                    <span>Asistente virtual</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {gestor && (
            <SidebarGroup>
              <SidebarGroupLabel>Administración</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {disponibles
                    .filter((v) => !GENERALES.includes(v))
                    .map((v) => (
                      <ItemMenu
                        key={v}
                        v={v}
                        actual={actual}
                        ir={ir}
                        icono={VISTAS[v].icono}
                        texto={VISTAS[v].menu}
                        badge={v === "acceso" ? pendientes : 0}
                      />
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>
        <SidebarFooter>
          <MenuUsuario u={u} email={me?.email ?? ""} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4!" />
          <V.icono className="size-4 text-muted-foreground" />
          <h1 className="text-sm font-medium">{V.titulo}</h1>
          <div className="ml-auto">
            <Notificaciones
              onAbrir={(enlace) => {
                const h = leerHash(enlace);
                ir(h.vista, h.abrir ? `/${h.abrir}` : "");
              }}
            />
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">
          {actual !== "inicio" && (
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {V.titulo}
              </h2>
              <p className="text-sm text-muted-foreground">{V.sub}</p>
            </div>
          )}
          <Suspense
            fallback={
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner /> Cargando…
              </div>
            }
          >
            {actual === "inicio" && (
              <Inicio
                u={u}
                gestor={gestor}
                pendientes={pendientes}
                ir={ir}
                abrirChat={() => setChatAbierto(true)}
              />
            )}
            {actual === "acceso" && <SolicitudesAcceso yo={u} />}
            {actual === "usuarios" && <Usuarios yo={u} />}
            {actual === "estructura" && <Estructura yo={u} />}
            {actual === "servicios" && <Servicios yo={u} />}
            {actual === "reportes" && <Reportes yo={u} />}
            {actual === "actividades" && (
              <Actividades
                yo={u}
                abrir={abrir}
                onAbierta={() => setAbrir(null)}
              />
            )}
            {actual === "solicitudes" && (
              <Solicitudes
                key={bandeja ?? ""}
                yo={u}
                abrir={abrir}
                onAbierta={() => setAbrir(null)}
                vistaInicial={bandeja}
              />
            )}
          </Suspense>
        </div>
      </SidebarInset>
      <Chat abierto={chatAbierto} onCambiar={setChatAbierto} />
    </SidebarProvider>
  );
}

function ItemMenu({
  v,
  actual,
  ir,
  icono: Icono,
  texto,
  badge = 0,
}: {
  v: Vista;
  actual: Vista;
  ir: (v: Vista) => void;
  icono: LucideIcon;
  texto: string;
  badge?: number;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={texto}
        isActive={actual === v}
        onClick={() => {
          ir(v);
          if (isMobile) setOpenMobile(false);
        }}
      >
        <Icono />
        <span>{texto}</span>
      </SidebarMenuButton>
      {badge > 0 && (
        <SidebarMenuBadge className="rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
          {badge}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
}

function MenuUsuario({ u, email }: { u: Usuario; email: string }) {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  {iniciales(u.nombres)}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{u.nombres}</span>
                <span className="truncate text-xs opacity-70">
                  {ROL_LABEL[u.rol]}
                </span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="grid text-sm leading-tight">
                <span className="truncate font-medium">{u.nombres}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {email}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut(auth)}>
              <LogOutIcon /> Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function TarjetaModulo({
  icono: Icono,
  titulo,
  texto,
  onClick,
  extra,
  proximo,
}: {
  icono: LucideIcon;
  titulo: string;
  texto: string;
  onClick?: () => void;
  extra?: React.ReactNode;
  proximo?: boolean;
}) {
  return (
    <Card
      className={
        proximo
          ? "opacity-70"
          : "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/30"
      }
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => onClick && e.key === "Enter" && onClick()}
    >
      <CardHeader>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icono className="size-5" />
          </div>
          {proximo ? <Badge variant="outline">Próximamente</Badge> : extra}
        </div>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{texto}</CardDescription>
      </CardHeader>
    </Card>
  );
}

function Inicio({
  u,
  gestor,
  pendientes,
  ir,
  abrirChat,
}: {
  u: Usuario;
  gestor: boolean;
  pendientes: number;
  ir: (v: Vista, extra?: string) => void;
  abrirChat: () => void;
}) {
  const hora = new Date().getHours();
  const saludo =
    hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  return (
    <>
      <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-[oklch(0.36_0.11_258)] to-[oklch(0.5_0.14_252)] text-white ring-0">
        <div className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-4 -bottom-24 size-48 rounded-full bg-white/5" />
        <CardContent className="relative flex flex-col gap-4 py-2">
          <div>
            <p className="text-sm text-white/75">{saludo},</p>
            <h2 className="text-3xl font-semibold tracking-tight">
              {u.nombres.split(" ")[0]}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className="h-6 gap-1.5 bg-white/15 px-2.5 text-white">
              <ShieldIcon /> {ROL_LABEL[u.rol]}
            </Badge>
            <Badge className="h-6 gap-1.5 bg-white/15 px-2.5 text-white">
              <MapPinIcon /> {u.ugel ?? "Alcance regional"}
            </Badge>
            {u.institucion && (
              <Badge className="h-6 gap-1.5 bg-white/15 px-2.5 text-white">
                <Building2Icon /> {u.institucion}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">
          Seguimiento
        </h3>
        <Seguimiento
          rolAtiende={["ADMIN", "DREA", "UGEL", "ESPECIALISTA"].includes(u.rol)}
          irABandeja={(b: VistaBandeja) => ir("solicitudes", `?${b}`)}
        />
      </section>

      {gestor && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium text-muted-foreground">
            Administración
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <TarjetaModulo
              icono={LogInIcon}
              titulo="Solicitudes de acceso"
              texto={
                pendientes > 0
                  ? `${pendientes} pendiente${pendientes === 1 ? "" : "s"} de revisión`
                  : "No hay solicitudes pendientes"
              }
              onClick={() => ir("acceso")}
              extra={
                pendientes > 0 && (
                  <Badge className="bg-amber-500 text-white">
                    {pendientes}
                  </Badge>
                )
              }
            />
            <TarjetaModulo
              icono={UsersIcon}
              titulo="Usuarios"
              texto="Roles, ubicación y estado de las cuentas"
              onClick={() => ir("usuarios")}
            />
            <TarjetaModulo
              icono={Building2Icon}
              titulo="Estructura institucional"
              texto="UGEL, instituciones educativas y áreas"
              onClick={() => ir("estructura")}
            />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">Servicios</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <TarjetaModulo
            icono={FileTextIcon}
            titulo="Solicitudes e incidencias"
            texto="Registra trámites, consultas e incidencias y sigue su atención."
            onClick={() => ir("solicitudes")}
          />
          <TarjetaModulo
            icono={CalendarCheckIcon}
            titulo="Actividades de supervisión"
            texto="Visitas, capacitaciones y asistencias técnicas con sus compromisos."
            onClick={() => ir("actividades")}
          />
          <TarjetaModulo
            icono={ListChecksIcon}
            titulo="Catálogo de servicios"
            texto="Requisitos, plazos y área responsable de cada trámite."
            onClick={() => ir("servicios")}
          />
          <TarjetaModulo
            icono={MessageCircleIcon}
            titulo="Asistente virtual"
            texto="Pregunta sobre trámites, plazos y el uso del sistema."
            onClick={abrirChat}
          />
          {u.rol !== "DOCENTE" && (
            <TarjetaModulo
              icono={BarChart3Icon}
              titulo="Reportes e indicadores"
              texto="Atención en plazo, satisfacción y ejecución, exportables."
              onClick={() => ir("reportes")}
            />
          )}
        </div>
      </section>
    </>
  );
}

/** Sesión válida en Firebase pero sin usuario en el sistema (spec 01, HU-01.5). */
function SinAcceso({ user }: { user: User }) {
  const [enviado, setEnviado] = useState(false);
  const verificar = !user.emailVerified;
  const Icono = verificar ? MailCheckIcon : ShieldCheckIcon;
  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icono className="size-6" />
          </div>
          <CardTitle className="text-lg">
            {verificar ? "Verifica tu correo" : "Tu cuenta aún no tiene acceso"}
          </CardTitle>
          <CardDescription>
            {verificar ? (
              <>
                Te enviamos un enlace a <strong>{user.email}</strong>. Ábrelo y
                luego vuelve a cargar esta página.
              </>
            ) : (
              <>
                No hay una solicitud aprobada para <strong>{user.email}</strong>
                . Cierra sesión y usa “Solicitar acceso”, o espera a que revisen
                tu solicitud.
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {verificar && (
            <>
              <Button
                onClick={() =>
                  user
                    .reload()
                    .then(() => user.getIdToken(true))
                    .then(() => location.reload())
                }
              >
                Ya lo verifiqué
              </Button>
              <Button
                variant="outline"
                disabled={enviado}
                onClick={() =>
                  sendEmailVerification(user).then(() => setEnviado(true))
                }
              >
                {enviado ? "Correo reenviado" : "Reenviar correo"}
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={() => signOut(auth)}>
            <LogOutIcon /> Cerrar sesión
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
