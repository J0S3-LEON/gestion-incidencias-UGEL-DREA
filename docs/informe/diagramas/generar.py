"""Genera los diagramas del informe en SVG (docs/informe/diagramas/*.svg).

Uso: python docs/informe/diagramas/generar.py
Los PNG del informe se obtienen renderizando estos SVG (ver docs/informe/README.md).
"""

from pathlib import Path
from html import escape

DIR = Path(__file__).resolve().parent
FUENTE = "Segoe UI, Arial, sans-serif"
TINTA = "#1f2937"
TENUE = "#4b5563"
AZUL = "#1d4f91"
AZUL_CLARO = "#e8f0fb"
GRIS = "#f3f4f6"
BORDE_GRIS = "#9ca3af"
NARANJA_CLARO = "#fdf0e6"
NARANJA = "#b4541a"
VERDE_CLARO = "#e9f6ef"
VERDE = "#1f7a4d"

ESTILOS = {
    "sistema": (AZUL_CLARO, AZUL, "none"),
    "externo": (GRIS, BORDE_GRIS, "6 4"),
    "persona": ("#ffffff", AZUL, "none"),
    "dato": (VERDE_CLARO, VERDE, "none"),
    "nube": (NARANJA_CLARO, NARANJA, "none"),
    "zona": ("none", "#cbd5e1", "8 6"),
}


class Lienzo:
    def __init__(self, ancho, alto, titulo):
        self.w, self.h, self.titulo = ancho, alto, titulo
        self.capa_fondo, self.capa = [], []

    def caja(self, x, y, w, h, titulo, texto="", tipo="sistema", etiqueta=None, tam=17):
        fondo, borde, guion = ESTILOS[tipo]
        destino = self.capa_fondo if tipo == "zona" else self.capa
        r = 14 if tipo != "persona" else 28
        destino.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fondo}" stroke="{borde}" '
            f'stroke-width="{1.5 if tipo == "zona" else 2}" stroke-dasharray="{guion}"/>')
        if tipo == "zona":
            destino.append(f'<text x="{x + 16}" y="{y + 26}" font-size="15" font-weight="600" fill="{TENUE}">{escape(titulo)}</text>')
            return
        lineas = texto.split("\n") if texto else []
        total = 22 + (len(lineas) * 19 if lineas else 0) + (18 if etiqueta else 0)
        ty = y + (h - total) / 2 + 17
        if etiqueta:
            destino.append(f'<text x="{x + w / 2}" y="{ty}" font-size="12" fill="{borde}" text-anchor="middle" font-weight="600">[{escape(etiqueta)}]</text>')
            ty += 20
        destino.append(f'<text x="{x + w / 2}" y="{ty}" font-size="{tam}" font-weight="700" fill="{TINTA}" text-anchor="middle">{escape(titulo)}</text>')
        for i, l in enumerate(lineas):
            destino.append(f'<text x="{x + w / 2}" y="{ty + 22 + i * 19}" font-size="13.5" fill="{TENUE}" text-anchor="middle">{escape(l)}</text>')

    def flecha(self, puntos, texto="", desplaz=(0, -8), doble=False, guion=False):
        d = " ".join(f"{'M' if i == 0 else 'L'} {x} {y}" for i, (x, y) in enumerate(puntos))
        extra = ' marker-start="url(#punta-inicio)"' if doble else ""
        self.capa.append(
            f'<path d="{d}" fill="none" stroke="#475569" stroke-width="1.8" marker-end="url(#punta)"{extra}'
            f'{" stroke-dasharray=\"6 4\"" if guion else ""}/>')
        if texto:
            # Etiqueta en el punto medio del tramo más largo.
            tramos = list(zip(puntos, puntos[1:]))
            (x1, y1), (x2, y2) = max(tramos, key=lambda t: abs(t[1][0] - t[0][0]) + abs(t[1][1] - t[0][1]))
            mx, my = (x1 + x2) / 2 + desplaz[0], (y1 + y2) / 2 + desplaz[1]
            for i, l in enumerate(texto.split("\n")):
                self.capa.append(
                    f'<text x="{mx}" y="{my + i * 16}" font-size="13" fill="{TENUE}" text-anchor="middle" '
                    f'paint-order="stroke" stroke="#ffffff" stroke-width="5">{escape(l)}</text>')

    def texto(self, x, y, t, tam=13, color=TENUE, ancla="start", peso="400"):
        self.capa.append(f'<text x="{x}" y="{y}" font-size="{tam}" fill="{color}" text-anchor="{ancla}" font-weight="{peso}">{escape(t)}</text>')

    def guardar(self, nombre):
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" font-family="{FUENTE}">
<defs>
<marker id="punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#475569"/></marker>
<marker id="punta-inicio" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#475569"/></marker>
</defs>
<rect width="100%" height="100%" fill="#ffffff"/>
{chr(10).join(self.capa_fondo)}
{chr(10).join(self.capa)}
</svg>'''
        (DIR / f"{nombre}.svg").write_text(svg, encoding="utf-8")


def contexto():
    c = Lienzo(1400, 760, "Contexto")
    c.caja(60, 40, 300, 110, "Director o docente", "Registra solicitudes e incidencias\ny sigue su atención", "persona", "Persona")
    c.caja(550, 40, 300, 110, "Especialista o personal UGEL", "Deriva, atiende y supervisa", "persona", "Persona")
    c.caja(1040, 40, 300, 110, "DREA y administrador", "Gestiona la estructura, usuarios,\ncatálogo y reportes regionales", "persona", "Persona")
    c.caja(450, 290, 500, 170, "Sistema de Gestión y Seguimiento", "Solicitudes, incidencias, actividades,\nevidencias, notificaciones, reportes\ny asistente con IA", "sistema", "Sistema de software", tam=21)
    c.caja(60, 560, 340, 130, "Firebase Authentication", "Identidad: correo y contraseña,\ncuenta de Google, verificación", "externo", "Sistema externo")
    c.caja(530, 560, 340, 130, "Workers AI", "Modelo de lenguaje Llama 3.3\npara el asistente", "externo", "Servicio externo")
    c.caja(1000, 560, 340, 130, "Correo electrónico", "Enlaces de verificación y\nrecuperación de contraseña", "externo", "Sistema externo")
    c.flecha([(210, 150), (210, 220), (560, 220), (560, 290)], "Registra y consulta (HTTPS)", (-120, -10))
    c.flecha([(700, 150), (700, 290)], "Atiende y deriva", (70, 0))
    c.flecha([(1190, 150), (1190, 220), (840, 220), (840, 290)], "Administra y analiza", (110, -10))
    c.flecha([(560, 460), (560, 510), (230, 510), (230, 560)], "Verifica tokens (JWT)", (-60, -10))
    c.flecha([(700, 460), (700, 560)], "Consultas con contexto", (90, 0))
    c.flecha([(230, 690), (230, 730), (1170, 730), (1170, 690)], "Envía correos de la cuenta", (0, -8))
    c.guardar("c4-contexto")


def contenedores():
    c = Lienzo(1500, 980, "Contenedores")
    c.caja(40, 40, 300, 100, "Usuario", "Navegador en computadora,\ntableta o celular", "persona", "Persona")
    c.caja(430, 160, 1030, 660, "Cloudflare (red perimetral, plan gratuito)", tipo="zona")
    c.caja(470, 210, 420, 120, "DNS y CDN", "drea.jleonlab.online, TLS,\ncaché de recursos estáticos", "nube", "Red perimetral")
    c.caja(990, 210, 430, 120, "SPA React", "React 19, Vite, Tailwind, shadcn/ui\n(assets estáticos)", "sistema", "Contenedor: página web")
    c.caja(470, 400, 420, 150, "API (Cloudflare Worker)", "Hono, TypeScript; autenticación,\nroles, flujo de estados, reportes,\nasistente; cron de recordatorios", "sistema", "Contenedor: API serverless")
    c.caja(470, 620, 200, 150, "D1", "Base relacional\nSQLite, 13\nmigraciones", "dato", "Base de datos")
    c.caja(690, 620, 200, 150, "KV", "Caché de catálogo,\nreportes y\nresúmenes", "dato", "Almacén clave-valor")
    c.caja(990, 620, 200, 150, "R2", "Evidencias:\nPDF, imágenes,\nWord y Excel", "dato", "Objetos")
    c.caja(1220, 620, 200, 150, "Workers AI", "Llama 3.3 70B\n(cuota por\nusuario y hora)", "nube", "Inferencia")
    c.caja(990, 400, 430, 150, "Rate limiting y Cron", "Límite por IP en rutas públicas;\nrecordatorios de plazo\nde lunes a viernes", "nube", "Servicios de la plataforma")
    c.caja(40, 400, 300, 150, "Firebase Authentication", "Emite y firma los\nID tokens (JWT)", "externo", "Sistema externo")
    c.caja(40, 850, 520, 100, "GitHub Actions", "Typecheck, pruebas, build, migraciones D1 y despliegue", "externo", "CI/CD")
    c.flecha([(340, 90), (800, 90), (800, 210)], "HTTPS", (0, -8))
    c.flecha([(890, 270), (990, 270)], "assets", (0, -10))
    c.flecha([(680, 330), (680, 400)], "/api/*", (40, 0))
    c.flecha([(190, 140), (190, 400)], "Inicia sesión", (60, 0))
    c.flecha([(470, 475), (340, 475)], "Valida firma\n(JWKS)", (0, -14))
    c.flecha([(570, 550), (570, 620)])
    c.flecha([(790, 550), (790, 620)])
    c.flecha([(890, 520), (940, 520), (940, 590), (1090, 590), (1090, 620)])
    c.flecha([(890, 540), (930, 540), (930, 600), (1320, 600), (1320, 620)])
    c.flecha([(990, 475), (890, 475)])
    c.flecha([(560, 900), (680, 900), (680, 820)], "wrangler deploy", (60, -10), guion=True)
    c.guardar("c4-contenedores")


def componentes():
    c = Lienzo(1500, 900, "Componentes")
    c.caja(40, 30, 1420, 840, "API (Cloudflare Worker) · worker/", tipo="zona")
    c.caja(80, 80, 360, 110, "index.ts", "Hono basePath /api, manejo de errores,\nexport fetch y scheduled (cron)", "sistema", "Punto de entrada")
    c.caja(560, 80, 380, 110, "Middleware de seguridad", "requireAuth (JWT de Firebase)\nrequireRol(...roles)", "sistema", "lib/auth.ts")
    c.caja(1060, 80, 360, 110, "Rutas públicas", "/health, catálogo, UGEL,\nsolicitud de acceso (rate limit)", "sistema", "routes/publico.ts")
    filas = [
        ("Solicitudes", "bandejas, flujo, derivación,\ncomentarios, exportación", "routes/solicitudes.ts"),
        ("Actividades", "agenda, ejecución,\ncompromisos", "routes/actividades.ts"),
        ("Evidencias", "subida a R2, validación\nde firma, descarga", "routes/evidencias.ts"),
        ("Reportes", "indicadores con caché KV,\ndetalle por institución", "routes/reportes.ts"),
        ("Asistente y chat", "contexto propio, historial,\nsugerencia y resumen", "routes/chat.ts, asistente.ts"),
        ("Administración", "acceso, usuarios,\nestructura, servicios", "routes/admin-*.ts"),
        ("Notificaciones", "bandeja, contador,\nmarcar como leídas", "routes/notificaciones.ts"),
    ]
    for i, (t, d, e) in enumerate(filas):
        x = 80 + (i % 4) * 345
        y = 280 + (i // 4) * 170
        c.caja(x, y, 320, 130, t, d, "sistema", e, tam=16)
    libs = [
        ("Reglas de flujo", "estados, permisos,\nvisibilidad por rol", "lib/flujo.ts"),
        ("Fechas", "días hábiles y feriados\ndel Perú, hora de Lima", "lib/fechas.ts"),
        ("Avisos", "reglas por evento y\nrecordatorios de plazo", "lib/notificaciones.ts"),
        ("IA y auditoría", "acceso a Workers AI;\nregistro de acciones", "lib/ia.ts, auditoria.ts"),
    ]
    for i, (t, d, e) in enumerate(libs):
        c.caja(80 + i * 345, 640, 320, 130, t, d, "dato", e, tam=16)
    c.flecha([(440, 135), (560, 135)])
    c.flecha([(750, 190), (750, 230), (240, 230), (240, 280)], "usuario y rol en el contexto", (0, -8))
    c.texto(1240, 222, "sin sesión; límite por IP", 13, TENUE, "middle")
    c.texto(760, 615, "Las rutas usan las bibliotecas compartidas de lib/", 14, TENUE, "middle")
    c.guardar("c4-componentes")


def datos():
    c = Lienzo(1500, 1000, "Modelo de datos")
    T = {
        "ugel": (60, 60, ["id PK", "codigo UQ", "nombre", "provincia"]),
        "institucion": (60, 330, ["id PK", "codigo_modular UQ", "nombre, nivel, distrito", "ugel_id FK", "activo"]),
        "area": (60, 650, ["id PK", "nombre UQ"]),
        "usuario": (440, 330, ["id PK", "firebase_uid UQ", "email UQ, nombres", "rol (6 roles)", "ugel_id FK, institucion_id FK", "area_id FK, activo"]),
        "servicio": (440, 60, ["id PK", "nombre UQ, requisitos", "tipo, instancia, prioridad", "plazo_dias", "area_id FK, activo"]),
        "solicitud": (830, 60, ["id PK", "codigo UQ (SOL-AAAA-N)", "tipo, asunto, estado", "prioridad, instancia", "servicio_id, institucion_id FK", "solicitante_id, responsable_id FK", "fecha_limite, atendido_en", "satisfaccion"]),
        "solicitud_historial": (1200, 60, ["id PK", "solicitud_id FK", "usuario_id FK", "accion", "estado_antes → nuevo", "comentario, detalle"]),
        "actividad": (830, 470, ["id PK", "tipo, titulo, objetivo", "estado", "fecha_programada", "institucion_id, ugel_id FK", "responsable_id FK", "solicitud_id FK", "resultados, participantes"]),
        "compromiso": (1200, 470, ["id PK", "actividad_id FK", "descripcion", "responsable", "fecha_limite", "cumplido"]),
        "evidencia": (1200, 300, ["id PK", "r2_key UQ, mime", "solicitud_id FK", "actividad_id FK"]),
        "notificacion": (440, 640, ["id PK", "usuario_id FK", "tipo, mensaje", "solicitud_id FK", "leida"]),
        "solicitud_acceso": (60, 820, ["id PK", "email, rol pedido", "estado"]),
        "auditoria": (440, 850, ["id PK", "usuario_id FK", "accion, entidad, ip"]),
        "asistente_uso / asistente_mensaje": (830, 820, ["usuario_id FK", "tipo / rol, contenido", "creado_en"]),
    }
    caja = {}
    for nombre, (x, y, cols) in T.items():
        w, h = 300 if "/" not in nombre else 330, 40 + 22 * len(cols)
        caja[nombre] = (x, y, w, h)
        c.capa.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#ffffff" stroke="{AZUL}" stroke-width="2"/>')
        c.capa.append(f'<path d="M {x} {y + 34} L {x + w} {y + 34}" stroke="{AZUL}" stroke-width="1.5"/>')
        c.capa.append(f'<rect x="{x}" y="{y}" width="{w}" height="34" rx="10" fill="{AZUL_CLARO}" stroke="none"/>')
        c.texto(x + 14, y + 23, nombre, 15, TINTA, peso="700")
        for i, col in enumerate(cols):
            c.texto(x + 14, y + 56 + i * 22, col, 13, TENUE)

    def borde(n, lado):
        x, y, w, h = caja[n]
        return {"izq": (x, y + h / 2), "der": (x + w, y + h / 2), "arr": (x + w / 2, y), "abj": (x + w / 2, y + h)}[lado]

    def rel(a, la, b, lb, card="1 : N"):
        (x1, y1), (x2, y2) = borde(a, la), borde(b, lb)
        if la in ("izq", "der"):
            pts = [(x1, y1), ((x1 + x2) / 2, y1), ((x1 + x2) / 2, y2), (x2, y2)]
        else:
            pts = [(x1, y1), (x1, (y1 + y2) / 2), (x2, (y1 + y2) / 2), (x2, y2)]
        c.flecha(pts, card, (0, -6))

    rel("ugel", "abj", "institucion", "arr")
    rel("institucion", "der", "usuario", "izq")
    rel("servicio", "der", "solicitud", "izq")
    rel("solicitud", "der", "solicitud_historial", "izq")
    rel("solicitud", "abj", "actividad", "arr", "1 : N (origen)")
    rel("actividad", "der", "compromiso", "izq")
    rel("solicitud", "der", "evidencia", "izq")
    rel("usuario", "abj", "notificacion", "arr")
    c.texto(60, 985, "PK: clave primaria · FK: clave foránea · UQ: valor único. Área agrupa usuarios y servicios. Usuario se relaciona además con solicitud (solicitante y responsable), actividad, evidencia, auditoría y asistente.", 13, TENUE)
    c.guardar("modelo-datos")


def estados():
    c = Lienzo(1500, 640, "Estados")
    E = {
        "REGISTRADA": (60, 250), "DERIVADA": (330, 250), "EN_ATENCION": (600, 250),
        "ATENDIDA": (900, 250), "CERRADA": (1200, 250), "OBSERVADA": (600, 470), "ANULADA": (200, 470),
    }
    for n, (x, y) in E.items():
        final = n in ("CERRADA", "ANULADA")
        c.caja(x, y, 220, 80, n.replace("_", " ").title().replace("En Atencion", "En atención"),
               "estado final" if final else "", "dato" if final else "sistema", tam=17)
    c.capa.append('<circle cx="30" cy="290" r="10" fill="#1f2937"/>')
    c.flecha([(40, 290), (60, 290)])
    c.flecha([(280, 290), (330, 290)], "derivar", (0, -12))
    c.flecha([(550, 290), (600, 290)], "iniciar", (0, -12))
    c.flecha([(820, 290), (900, 290)], "atender", (0, -12))
    c.flecha([(1120, 290), (1200, 290)], "cerrar", (0, -12))
    c.flecha([(680, 330), (680, 470)], "observar", (-42, 0))
    c.flecha([(740, 470), (740, 330)], "subsanar", (46, 0))
    c.flecha([(1010, 250), (1010, 190), (710, 190), (710, 250)], "reabrir (solicitante)", (0, -10))
    c.flecha([(170, 330), (170, 400), (270, 400), (270, 470)], "anular", (-60, -10))
    c.flecha([(440, 330), (440, 400), (330, 400), (330, 470)], "anular", (60, -10))
    c.flecha([(440, 250), (440, 140), (170, 140), (170, 250)], "escalar a la DREA", (0, -10))
    c.flecha([(400, 250), (400, 210), (360, 210), (360, 250)], "re-derivar", (0, -8))
    c.texto(60, 600, "Cada transición valida el rol (solicitante, gestor o responsable) y el estado actual; si otro usuario cambió la solicitud antes, la API responde 409.", 14, TENUE)
    c.guardar("estados-solicitud")


def cicd():
    c = Lienzo(1500, 420, "CI/CD")
    pasos = [
        ("git push", "rama main", "persona"),
        ("Typecheck", "tsc -b", "sistema"),
        ("Pruebas", "Vitest: 107 pruebas\nAPI contra D1 local", "sistema"),
        ("Build", "Vite: SPA + Worker", "sistema"),
        ("Migraciones", "wrangler d1\nmigrations apply", "dato"),
        ("Despliegue", "wrangler deploy\n(drea.jleonlab.online)", "nube"),
    ]
    for i, (t, d, k) in enumerate(pasos):
        x = 40 + i * 240
        c.caja(x, 150, 200, 120, t, d, k, tam=17)
        if i:
            c.flecha([(x - 40, 210), (x, 210)])
    c.caja(270, 60, 680, 300, "Job 1 · verificar", tipo="zona")
    c.caja(990, 60, 470, 300, "Job 2 · desplegar (entorno produccion, secretos)", tipo="zona")
    c.texto(40, 400, "Si el job 1 falla, el job 2 no se ejecuta: ningún cambio llega a producción sin pasar typecheck, pruebas y build.", 14, TENUE)
    c.guardar("cicd")


for f in (contexto, contenedores, componentes, datos, estados, cicd):
    f()
print("Diagramas generados en", DIR)
