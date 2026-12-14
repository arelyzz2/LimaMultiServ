"""Datos y persistencia local del negocio."""
import os
import json
import sqlite3
from datetime import datetime, timezone
from contextlib import contextmanager

_correo_duena_configurado = os.environ.get("OWNER_EMAIL", "").strip().lower()
CORREOS_DUENOS = {_correo_duena_configurado} if _correo_duena_configurado else set()
USUARIOS = {}

ESTADOS = ["Pendiente", "En proceso", "Terminado"]
CATEGORIAS = [("Capas patronales", "capas.jpg"), ("Bandas de honor", "bandas.jpg"),
              ("Banderas", "banderas.jpg"), ("Banderolas", "banderolas.jpg")]
CATEGORIA_PEDIDO = {
    "Capas patronales": "Capa patronal",
    "Bandas de honor": "Banda de honor",
    "Banderas": "Bandera",
    "Banderolas": "Banderola",
}

CATALOGO = [
    dict(id=1, nombre="Capa patronal bordada", categoria="Capas patronales", precio=450.0, imagen="capa1.jpg", destacado=True,
         descripcion="Terciopelo con hilo dorado y detalles artesanales."),
    dict(id=2, nombre="Banda de honor clásica", categoria="Bandas de honor", precio=120.0, imagen="banda1.jpg", destacado=True,
         descripcion="Satén con flecos y bordado de nombre."),
    dict(id=3, nombre="Bandera institucional", categoria="Banderas", precio=120.0, imagen="bandera1.jpg", destacado=True,
         descripcion="Tela resistente, medidas estándar 1.20 × 0.80 m."),
    dict(id=4, nombre="Banderola de ceremonia", categoria="Banderolas", precio=200.0, imagen="banderola1.jpg", destacado=True,
         descripcion="Acabado en bordado, ideal para desfiles."),
]
CLIENTES = [dict(nombre="María Quispe", correo="maria@correo.pe", telefono="900 111 222"),
            dict(nombre="Colegio San Miguel", correo="colegio@correo.pe", telefono="900 333 444"),
            dict(nombre="José Huamán", correo="jose@correo.pe", telefono="900 555 666")]
PEDIDOS = [  # entrega en formato AAAA-MM-DD, None = por coordinar
    dict(id=1, cliente="María Quispe", correo="", tipo="Capa patronal", entrega="2026-11-22", estado="Pendiente", detalle="Capa vino con bordado dorado.", adjuntos=[]),
    dict(id=2, cliente="Colegio San Miguel", correo="", tipo="Banderas", entrega="2026-11-25", estado="En proceso", detalle="Cuatro banderas institucionales.", adjuntos=[]),
    dict(id=3, cliente="Hermandad Virgen del Rosario", correo="", tipo="Bandas de honor", entrega="2026-11-28", estado="En proceso", detalle="Doce bandas con nombre.", adjuntos=[]),
    dict(id=4, cliente="José Huamán", correo="", tipo="Prenda personalizada", entrega="2026-12-02", estado="Pendiente", detalle="Según imagen de referencia.", adjuntos=[]),
    dict(id=5, cliente="Municipalidad Distrital", correo="", tipo="Banderolas", entrega="2026-11-10", estado="Terminado", detalle="Seis banderolas.", adjuntos=[]),
]

_db_path = None


@contextmanager
def _conexion(path):
    conn = sqlite3.connect(path)
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def nuevo_id(lista):
    return max((x["id"] for x in lista), default=0) + 1


def _guardar_en_conexion(conn):
    conn.execute("DELETE FROM usuarios")
    usuarios_unicos = {}
    for correo, usuario in USUARIOS.items():
        clave = correo.strip().lower()
        if clave:
            usuarios_unicos[clave] = (clave, usuario["nombre"], usuario["hash"], 0)
    conn.executemany(
        "INSERT OR REPLACE INTO usuarios(correo, nombre, hash, dueno) VALUES (?, ?, ?, ?)",
        list(usuarios_unicos.values()),
    )

    clientes_unicos = {}
    for c in CLIENTES:
        clave = c.get("correo", "").strip().lower()
        if clave:
            clientes_unicos[clave] = {
                "correo": clave,
                "nombre": c["nombre"],
                "telefono": c.get("telefono", ""),
                "foto": c.get("foto", ""),
            }
    CLIENTES[:] = list(clientes_unicos.values())

    conn.execute("DELETE FROM clientes")
    conn.executemany(
        "INSERT OR REPLACE INTO clientes(correo, nombre, telefono, foto) VALUES (?, ?, ?, ?)",
        [(c["correo"], c["nombre"], c["telefono"], c["foto"]) for c in CLIENTES],
    )

    conn.execute("DELETE FROM pedidos")
    conn.executemany(
        """INSERT OR REPLACE INTO pedidos(id, cliente, correo, tipo, producto, cantidad, entrega, estado,
                                          detalle, adjuntos)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        [(p["id"], p["cliente"], p.get("correo", "").strip().lower(), p["tipo"], p.get("producto", ""),
          p.get("cantidad", 1), p["entrega"], p["estado"], p["detalle"],
          json.dumps(p.get("adjuntos", [])))
         for p in PEDIDOS],
    )

    conn.execute("DELETE FROM catalogo")
    conn.executemany(
        """INSERT OR REPLACE INTO catalogo(id, nombre, categoria, precio, imagen, destacado, descripcion)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        [(p["id"], p["nombre"], p["categoria"], p["precio"], p["imagen"],
          int(p["destacado"]), p["descripcion"]) for p in CATALOGO],
    )


def iniciar_base_datos(path):
    """Crea el esquema local y carga los datos guardados, o los datos iniciales."""
    global _db_path
    _db_path = os.path.abspath(path)
    os.makedirs(os.path.dirname(_db_path), exist_ok=True)
    with _conexion(_db_path) as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS usuarios (
                correo TEXT PRIMARY KEY, nombre TEXT NOT NULL, hash TEXT NOT NULL,
                dueno INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS clientes (
                correo TEXT PRIMARY KEY, nombre TEXT NOT NULL, telefono TEXT NOT NULL DEFAULT '',
                foto TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS pedidos (
                id INTEGER PRIMARY KEY, cliente TEXT NOT NULL, correo TEXT NOT NULL DEFAULT '',
                tipo TEXT NOT NULL, producto TEXT NOT NULL DEFAULT '',
                cantidad INTEGER NOT NULL DEFAULT 1,
                entrega TEXT, estado TEXT NOT NULL, detalle TEXT NOT NULL,
                adjuntos TEXT NOT NULL DEFAULT '[]'
            );
            CREATE TABLE IF NOT EXISTS catalogo (
                id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, categoria TEXT NOT NULL,
                precio REAL, imagen TEXT NOT NULL, destacado INTEGER NOT NULL,
                descripcion TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS mensajes_chat (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                correo TEXT NOT NULL,
                emisor TEXT NOT NULL CHECK (emisor IN ('cliente', 'duena')),
                mensaje TEXT NOT NULL,
                creado_en TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS codigos_recuperacion (
                llave TEXT PRIMARY KEY,
                correo TEXT NOT NULL,
                hash TEXT NOT NULL,
                vence TEXT NOT NULL,
                intentos INTEGER NOT NULL DEFAULT 0,
                enviado TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS cotizaciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pedido_id INTEGER NOT NULL,
                monto REAL NOT NULL,
                base_monto REAL NOT NULL,
                detalles TEXT NOT NULL DEFAULT '',
                estado TEXT NOT NULL DEFAULT 'Pendiente',
                creada_en TEXT NOT NULL,
                respondida_en TEXT
            );
            CREATE TABLE IF NOT EXISTS pagos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pedido_id INTEGER NOT NULL,
                monto REAL NOT NULL,
                metodo TEXT NOT NULL,
                comprobante TEXT NOT NULL DEFAULT '',
                estado TEXT NOT NULL DEFAULT 'Pendiente',
                referencia TEXT NOT NULL DEFAULT '',
                creado_en TEXT NOT NULL,
                actualizado_en TEXT
            );
            CREATE TABLE IF NOT EXISTS produccion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pedido_id INTEGER NOT NULL,
                etapa TEXT NOT NULL,
                responsable TEXT NOT NULL DEFAULT '',
                estado TEXT NOT NULL DEFAULT 'Pendiente',
                inicio TEXT,
                fin TEXT,
                observaciones TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS inventario (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                unidad TEXT NOT NULL,
                stock REAL NOT NULL DEFAULT 0,
                minimo REAL NOT NULL DEFAULT 0,
                activo INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS movimientos_inventario (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER NOT NULL,
                tipo TEXT NOT NULL,
                cantidad REAL NOT NULL,
                motivo TEXT NOT NULL DEFAULT '',
                creado_en TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_mensajes_chat_correo_id
                ON mensajes_chat(correo, id);
        """)
        columnas_pedidos = {row[1] for row in conn.execute("PRAGMA table_info(pedidos)")}
        if "adjuntos" not in columnas_pedidos:
            conn.execute("ALTER TABLE pedidos ADD COLUMN adjuntos TEXT NOT NULL DEFAULT '[]'")
        if "correo" not in columnas_pedidos:
            conn.execute("ALTER TABLE pedidos ADD COLUMN correo TEXT NOT NULL DEFAULT ''")
        if "producto" not in columnas_pedidos:
            conn.execute("ALTER TABLE pedidos ADD COLUMN producto TEXT NOT NULL DEFAULT ''")
        if "cantidad" not in columnas_pedidos:
            conn.execute("ALTER TABLE pedidos ADD COLUMN cantidad INTEGER NOT NULL DEFAULT 1")
        columnas_clientes = {row[1] for row in conn.execute("PRAGMA table_info(clientes)")}
        if "foto" not in columnas_clientes:
            conn.execute("ALTER TABLE clientes ADD COLUMN foto TEXT NOT NULL DEFAULT ''")
        existentes = conn.execute("SELECT COUNT(*) FROM usuarios").fetchone()[0]
        if not existentes:
            _guardar_en_conexion(conn)
            return

        conn.execute("DELETE FROM usuarios WHERE dueno = 1")
        usuarios = conn.execute(
            "SELECT correo, nombre, hash FROM usuarios WHERE dueno = 0").fetchall()
        USUARIOS.clear()
        CORREOS_DUENOS.clear()
        if _correo_duena_configurado:
            CORREOS_DUENOS.add(_correo_duena_configurado)
        for correo, nombre, password_hash in usuarios:
            USUARIOS[correo] = {"nombre": nombre, "hash": password_hash}

        CLIENTES[:] = [
            {"correo": correo, "nombre": nombre, "telefono": telefono, "foto": foto}
            for correo, nombre, telefono, foto in conn.execute(
                "SELECT correo, nombre, telefono, foto FROM clientes ORDER BY rowid")]
        PEDIDOS[:] = [
            {"id": ident, "cliente": cliente, "correo": correo, "tipo": tipo,
             "producto": producto, "cantidad": cantidad, "entrega": entrega,
             "estado": estado, "detalle": detalle, "adjuntos": json.loads(adjuntos)}
            for ident, cliente, correo, tipo, producto, cantidad, entrega, estado, detalle, adjuntos in conn.execute(
                """SELECT id, cliente, correo, tipo, producto, cantidad, entrega, estado,
                          detalle, adjuntos
                   FROM pedidos ORDER BY id""")]
        CATALOGO[:] = [
            {"id": ident, "nombre": nombre, "categoria": categoria, "precio": precio,
             "imagen": imagen, "destacado": bool(destacado), "descripcion": descripcion}
            for ident, nombre, categoria, precio, imagen, destacado, descripcion in conn.execute(
                """SELECT id, nombre, categoria, precio, imagen, destacado, descripcion
                   FROM catalogo ORDER BY id""")]


def guardar_datos():
    """Persiste los cambios en una transacción SQLite."""
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        _guardar_en_conexion(conn)


def cotizar(pedido_id, cantidad, tipo, tela="", medidas="", acabado="", descripcion=""):
    """Calcula una cotización determinista sin servicios externos."""
    bases = {
        "Capa patronal": 450.0,
        "Banda de honor": 120.0,
        "Bandera": 120.0,
        "Banderola": 200.0,
        "Otra prenda": 250.0,
    }
    base = bases.get(tipo, 250.0)
    tela_factor = 1.25 if tela.strip().lower() in {"terciopelo", "seda", "piel"} else 1.0
    acabado_factor = 1.20 if len(acabado.strip()) >= 4 else 1.0
    complejidad = 0.15 if medidas.strip() and descripcion.strip() else 0.0
    monto = round(base * tela_factor * acabado_factor * (1 + complejidad) * cantidad, 2)
    detalles = (
        f"Tipo: {tipo}; Tela: {tela or 'Por coordinar'}; "
        f"Medidas: {medidas or 'Por coordinar'}; Acabado: {acabado or 'Básico'}"
    )
    return monto, base, detalles


def guardar_cotizacion(pedido_id, monto, base_monto, detalles, estado="Pendiente"):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        existe = conn.execute(
            "SELECT id FROM cotizaciones WHERE pedido_id = ? LIMIT 1",
            (pedido_id,),
        ).fetchone()
        if existe:
            conn.execute(
                """UPDATE cotizaciones SET monto=?, base_monto=?, detalles=?, estado=?,
                                          creada_en=?, respondida_en=NULL
                   WHERE pedido_id=?""",
                (monto, base_monto, detalles, estado, now, pedido_id),
            )
            ident = existe[0]
        else:
            cursor = conn.execute(
                """INSERT INTO cotizaciones(pedido_id, monto, base_monto, detalles, estado, creada_en)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (pedido_id, monto, base_monto, detalles, estado, now),
            )
            ident = cursor.lastrowid
    return ident


def cotizacion_pedido(pedido_id):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        row = conn.execute(
            """SELECT id, pedido_id, monto, base_monto, detalles, estado, creada_en, respondida_en
               FROM cotizaciones WHERE pedido_id=?""",
            (pedido_id,),
        ).fetchone()
    if row is None:
        return None
    return dict(id=row[0], pedido_id=row[1], monto=row[2], base_monto=row[3],
                detalles=row[4], estado=row[5], creada_en=row[6], respondida_en=row[7])


def responder_cotizacion(pedido_id, estado):
    if estado not in {"Aprobada", "Rechazada"}:
        raise ValueError("Estado de cotización no válido.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        conn.execute(
            "UPDATE cotizaciones SET estado=?, respondida_en=? WHERE pedido_id=?",
            (estado, now, pedido_id),
        )


def registrar_pago(pedido_id, monto, metodo, comprobante="", referencia=""):
    if monto < 0:
        raise ValueError("El monto no puede ser negativo.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        cursor = conn.execute(
            """INSERT INTO pagos(pedido_id, monto, metodo, comprobante, estado, referencia, creado_en)
               VALUES (?, ?, ?, ?, 'Pendiente', ?, ?)""",
            (pedido_id, monto, metodo, comprobante, referencia, now),
        )
    return cursor.lastrowid


def pagos_pedido(pedido_id):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        rows = conn.execute(
            """SELECT id, pedido_id, monto, metodo, comprobante, estado, referencia,
                      creado_en, actualizado_en
               FROM pagos WHERE pedido_id=? ORDER BY id DESC""",
            (pedido_id,),
        ).fetchall()
    return [dict(id=row[0], pedido_id=row[1], monto=row[2], metodo=row[3],
                 comprobante=row[4], estado=row[5], referencia=row[6],
                 creado_en=row[7], actualizado_en=row[8]) for row in rows]


def actualizar_pago(pago_id, estado):
    if estado not in {"Pendiente", "Confirmado", "Rechazado"}:
        raise ValueError("Estado de pago no válido.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        conn.execute(
            "UPDATE pagos SET estado=?, actualizado_en=? WHERE id=?",
            (estado, now, pago_id),
        )


def etapas_produccion(pedido_id):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        rows = conn.execute(
            """SELECT id, pedido_id, etapa, responsable, estado, inicio, fin, observaciones
               FROM produccion WHERE pedido_id=? ORDER BY id""",
            (pedido_id,),
        ).fetchall()
    return [dict(id=row[0], pedido_id=row[1], etapa=row[2], responsable=row[3],
                 estado=row[4], inicio=row[5], fin=row[6], observaciones=row[7])
            for row in rows]


def inicializar_produccion(pedido_id):
    if etapas_produccion(pedido_id):
        return
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.executemany(
            """INSERT INTO produccion(pedido_id, etapa, responsable, estado)
               VALUES (?, ?, '', 'Pendiente')""",
            [(pedido_id, etapa) for etapa in (
                "Diseño y corte", "Confección", "Bordado y acabados",
                "Control de calidad", "Listo para entrega",
            )],
        )


def actualizar_etapa(etapa_id, responsable, estado, inicio, fin, observaciones):
    if estado not in {"Pendiente", "En proceso", "Terminado"}:
        raise ValueError("Estado de producción no válido.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute(
            """UPDATE produccion
               SET responsable=?, estado=?, inicio=NULLIF(?, ''), fin=NULLIF(?, ''),
                   observaciones=?
               WHERE id=?""",
            (responsable, estado, inicio, fin, observaciones, etapa_id),
        )


def inventario():
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        rows = conn.execute(
            """SELECT id, nombre, unidad, stock, minimo, activo
               FROM inventario WHERE activo=1 ORDER BY nombre""",
        ).fetchall()
    return [dict(id=row[0], nombre=row[1], unidad=row[2], stock=row[3],
                 minimo=row[4], activo=bool(row[5])) for row in rows]


def guardar_item_inventario(nombre, unidad, stock, minimo):
    if not nombre or not unidad or stock < 0 or minimo < 0:
        raise ValueError("Datos de inventario no válidos.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        cursor = conn.execute(
            "INSERT INTO inventario(nombre, unidad, stock, minimo) VALUES (?, ?, ?, ?)",
            (nombre, unidad, stock, minimo),
        )
    return cursor.lastrowid


def movimiento_inventario(item_id, tipo, cantidad, motivo):
    if tipo not in {"Entrada", "Salida"} or cantidad <= 0:
        raise ValueError("Movimiento de inventario no válido.")
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        row = conn.execute(
            "SELECT stock FROM inventario WHERE id=? AND activo=1",
            (item_id,),
        ).fetchone()
        if row is None:
            raise ValueError("El insumo no existe.")
        nuevo_stock = row[0] + cantidad if tipo == "Entrada" else row[0] - cantidad
        if nuevo_stock < 0:
            raise ValueError("No hay stock suficiente.")
        conn.execute("UPDATE inventario SET stock=? WHERE id=?", (nuevo_stock, item_id))
        conn.execute(
            """INSERT INTO movimientos_inventario(item_id, tipo, cantidad, motivo, creado_en)
               VALUES (?, ?, ?, ?, ?)""",
            (item_id, tipo, cantidad, motivo, now),
        )


def movimientos_inventario(item_id=None):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    query = """SELECT m.id, m.item_id, i.nombre, m.tipo, m.cantidad, m.motivo, m.creado_en
               FROM movimientos_inventario m
               JOIN inventario i ON i.id=m.item_id"""
    params = ()
    if item_id is not None:
        query += " WHERE m.item_id=?"
        params = (item_id,)
    query += " ORDER BY m.id DESC"
    with _conexion(_db_path) as conn:
        rows = conn.execute(query, params).fetchall()
    return [dict(id=row[0], item_id=row[1], nombre=row[2], tipo=row[3],
                 cantidad=row[4], motivo=row[5], creado_en=row[6]) for row in rows]


def reporte_operativo():
    estados = {estado: 0 for estado in ESTADOS}
    for pedido in PEDIDOS:
        if pedido["estado"] in estados:
            estados[pedido["estado"]] += 1
    productos = {}
    for pedido in PEDIDOS:
        clave = pedido.get("producto") or pedido["tipo"]
        productos[clave] = productos.get(clave, 0) + pedido.get("cantidad", 1)
    pagos = []
    if _db_path is not None:
        with _conexion(_db_path) as conn:
            pagos = conn.execute(
                "SELECT estado, COALESCE(SUM(monto), 0) FROM pagos GROUP BY estado"
            ).fetchall()
    return {
        "estados": estados,
        "productos": sorted(productos.items(), key=lambda item: -item[1])[:10],
        "pagos": dict(pagos),
    }


def guardar_codigo_recuperacion(llave, correo, password_hash, vence, enviado):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute(
            """INSERT INTO codigos_recuperacion(llave, correo, hash, vence, intentos, enviado)
               VALUES (?, ?, ?, ?, 0, ?)
               ON CONFLICT(llave) DO UPDATE SET correo=excluded.correo, hash=excluded.hash,
                   vence=excluded.vence, intentos=0, enviado=excluded.enviado""",
            (llave, correo, password_hash, vence, enviado),
        )


def codigo_recuperacion(llave):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        row = conn.execute(
            """SELECT correo, hash, vence, intentos, enviado
               FROM codigos_recuperacion WHERE llave = ?""",
            (llave,),
        ).fetchone()
    if row is None:
        return None
    return dict(correo=row[0], hash=row[1], vence=row[2], intentos=row[3], enviado=row[4])


def incrementar_intentos_recuperacion(llave):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute(
            "UPDATE codigos_recuperacion SET intentos=intentos+1 WHERE llave = ?",
            (llave,),
        )
        conn.execute(
            "DELETE FROM codigos_recuperacion WHERE llave = ? AND intentos >= 5",
            (llave,),
        )


def borrar_codigo_recuperacion(llave):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute("DELETE FROM codigos_recuperacion WHERE llave = ?", (llave,))


def borrar_codigos_recuperacion_usuario(correo):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute("DELETE FROM codigos_recuperacion WHERE correo = ?", (correo,))


def actualizar_correo_chat(correo_anterior, correo_nuevo):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        conn.execute(
            "UPDATE mensajes_chat SET correo = ? WHERE correo = ?",
            (correo_nuevo, correo_anterior),
        )


def guardar_mensaje_chat(correo, emisor, mensaje):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    creado_en = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _conexion(_db_path) as conn:
        cursor = conn.execute(
            "INSERT INTO mensajes_chat(correo, emisor, mensaje, creado_en) VALUES (?, ?, ?, ?)",
            (correo, emisor, mensaje, creado_en))
        return cursor.lastrowid


def mensajes_chat(correo, desde_id=0):
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        rows = conn.execute(
            """SELECT id, emisor, mensaje, creado_en FROM mensajes_chat
               WHERE correo = ? AND id > ? ORDER BY id""",
            (correo, desde_id)).fetchall()
    return [
        {"id": ident, "emisor": emisor, "mensaje": mensaje, "creado_en": creado_en}
        for ident, emisor, mensaje, creado_en in rows
    ]


def conversaciones_chat():
    if _db_path is None:
        raise RuntimeError("La base de datos no se ha inicializado.")
    with _conexion(_db_path) as conn:
        rows = conn.execute(
            """SELECT m.correo, c.nombre, m.mensaje, m.creado_en, m.id,
                      (SELECT COUNT(*) FROM mensajes_chat total
                       WHERE total.correo = m.correo) AS cantidad
               FROM mensajes_chat m
               LEFT JOIN clientes c ON c.correo = m.correo
               WHERE m.id = (
                   SELECT MAX(ultimo.id) FROM mensajes_chat ultimo
                   WHERE ultimo.correo = m.correo
               )
               ORDER BY m.id DESC"""
        ).fetchall()
    return [
        {"correo": correo, "nombre": nombre or correo, "mensaje": mensaje,
         "creado_en": creado_en, "id": ident, "cantidad": cantidad}
        for correo, nombre, mensaje, creado_en, ident, cantidad in rows
    ]


def resumen():
    n = lambda e: sum(p["estado"] == e for p in PEDIDOS)
    return [("Total de pedidos", len(PEDIDOS), "pedidos"), ("Pedidos pendientes", n("Pendiente"), "reloj"),
            ("Pedidos en proceso", n("En proceso"), "aguja"), ("Pedidos terminados", n("Terminado"), "check")]


def precio_txt(p):
    return f"S/ {p:,.2f}" if p is not None else "Precio a coordinar"