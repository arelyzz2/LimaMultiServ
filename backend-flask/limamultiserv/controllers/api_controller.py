import re
from flask import Blueprint, abort, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash
from controllers.auth_controller import _autenticar_duena
import models


class APIController:
    """JSON endpoints used by the Angular application."""
    bp = Blueprint("api", __name__, url_prefix="/api")

    @staticmethod
    def _user():
        if "correo" not in session:
            return None
        return {
            "correo": session["correo"],
            "nombre": session["nombre"],
            "dueno": bool(session.get("dueno")),
            "telefono": session.get("telefono", ""),
            "foto": session.get("foto", ""),
        }

    @staticmethod
    def _require_user(owner=None):
        user = APIController._user()
        if user is None:
            return None, (jsonify(error="Inicia sesión para continuar."), 401)
        if owner is not None and user["dueno"] != owner:
            return None, (jsonify(error="No tienes permiso para realizar esta acción."), 403)
        return user, None

    @staticmethod
    @bp.get("/auth/session")
    def session_info():
        return jsonify(user=APIController._user())

    @staticmethod
    @bp.post("/auth/login")
    def login():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(error="El cuerpo debe ser un objeto JSON."), 400
        email = data.get("correo", data.get("email", ""))
        password = data.get("clave", data.get("password", ""))
        if not isinstance(email, str) or not isinstance(password, str):
            return jsonify(error="Correo y contraseña son obligatorios."), 400
        email = email.strip().lower()
        user = models.USUARIOS.get(email)

        if email in models.CORREOS_DUENOS or user is None:
            owner, error = _autenticar_duena(email, password)
            if owner and owner["email"].strip().lower() == email:
                session.clear()
                session.update(
                    correo=owner["email"],
                    nombre=owner["nombre"],
                    dueno=True,
                    telefono=owner.get("telefono", ""),
                    foto=owner.get("foto", ""),
                )
                return jsonify(APIController._user())
            if error == "service":
                return jsonify(error="No se pudo verificar el acceso privado."), 503

        if user is None or not check_password_hash(user["hash"], password):
            return jsonify(error="Correo o contraseña incorrectos."), 401

        client = next((item for item in models.CLIENTES if item["correo"] == email), {})
        session.clear()
        session.update(
            correo=email,
            nombre=user["nombre"],
            dueno=False,
            foto=client.get("foto", ""),
        )
        return jsonify(APIController._user())

    @staticmethod
    @bp.post("/auth/register")
    def register():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(error="El cuerpo debe ser un objeto JSON."), 400
        name = data.get("nombre", "")
        email = data.get("correo", data.get("email", ""))
        password = data.get("clave", data.get("password", ""))
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100:
            return jsonify(error="Ingresa tu nombre completo (máximo 100 caracteres)."), 400
        if (not isinstance(email, str) or len(email.strip()) > 254
                or not re.fullmatch(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+", email.strip().lower())):
            return jsonify(error="Ingresa un correo electrónico válido."), 400
        if not isinstance(password, str) or not 6 <= len(password) <= 128:
            return jsonify(error="La contraseña debe tener entre 6 y 128 caracteres."), 400

        email = email.strip().lower()
        if email in models.USUARIOS or email in models.CORREOS_DUENOS:
            return jsonify(error="Este correo ya está registrado."), 409

        models.USUARIOS[email] = {
            "nombre": name.strip(),
            "hash": generate_password_hash(password),
        }
        models.CLIENTES.append(dict(nombre=name.strip(), correo=email, telefono=""))
        models.guardar_datos()
        return jsonify(message="Cuenta creada. Ya puedes iniciar sesión."), 201

    @staticmethod
    @bp.post("/auth/logout")
    def logout():
        session.clear()
        return "", 204

    @staticmethod
    @bp.get("/inicio")
    def home():
        return jsonify(categorias=models.CATEGORIAS)

    @staticmethod
    @bp.get("/catalogo")
    def catalog():
        category = request.args.get("categoria", "").strip()
        search = request.args.get("q", "").strip()
        categories = [name for name, _ in models.CATEGORIAS]
        if category not in categories:
            category = ""
        products = list(models.CATALOGO)
        if category:
            products = [item for item in products if item["categoria"] == category]
        if search:
            term = search.casefold()
            products = [
                item for item in products
                if term in " ".join(
                    (item["nombre"], item["categoria"], item["descripcion"])).casefold()
            ]
        return jsonify(
            categorias=categories,
            productos=products,
            categoria=category,
            busqueda=search,
        )

    @staticmethod
    @bp.get("/nuestra-historia")
    def story():
        return jsonify(titulo="Nuestra historia")

    @staticmethod
    @bp.get("/cuenta")
    def customer_dashboard():
        user, error = APIController._require_user(owner=False)
        if error:
            return error
        client = next((item for item in models.CLIENTES if item["correo"] == user["correo"]), None)
        if client is None:
            abort(404)
        orders = sorted(
            (item for item in models.PEDIDOS if item.get("correo") == user["correo"]),
            key=lambda item: -item["id"],
        )
        return jsonify(
            cliente=client,
            pedidos=orders[:5],
            total=len(orders),
            pendientes=sum(item["estado"] == "Pendiente" for item in orders),
        )

    @staticmethod
    @bp.get("/cuenta/pedidos")
    def customer_orders():
        user, error = APIController._require_user(owner=False)
        if error:
            return error
        orders = sorted(
            (item for item in models.PEDIDOS if item.get("correo") == user["correo"]),
            key=lambda item: -item["id"],
        )
        quotes = {
            str(item["id"]): models.cotizacion_pedido(item["id"])
            for item in orders
        }
        return jsonify(pedidos=orders, cotizaciones=quotes)

    @staticmethod
    @bp.route("/cuenta/chat/mensajes", methods=["GET", "POST"])
    def customer_messages():
        user, error = APIController._require_user(owner=False)
        if error:
            return error
        if request.method == "POST":
            data = request.get_json(silent=True)
            if not isinstance(data, dict):
                return jsonify(error="El cuerpo del mensaje debe ser un objeto JSON."), 400
            message = data.get("mensaje", "")
            if not isinstance(message, str) or not message.strip() or len(message) > 2000:
                return jsonify(error="Escribe un mensaje de hasta 2000 caracteres."), 400
            ident = models.guardar_mensaje_chat(user["correo"], "cliente", message.strip())
            return jsonify(models.mensajes_chat(user["correo"], ident - 1)[0]), 201
        after_id = request.args.get("desde", default=0, type=int)
        if after_id is None or after_id < 0:
            return jsonify(error="El identificador debe ser un entero no negativo."), 400
        return jsonify(models.mensajes_chat(user["correo"], after_id))

    @staticmethod
    @bp.get("/admin")
    def admin_dashboard():
        _, error = APIController._require_user(owner=True)
        if error:
            return error
        orders = sorted(models.PEDIDOS, key=lambda item: -item["id"])[:5]
        upcoming = sorted(
            (item for item in models.PEDIDOS if item["estado"] != "Terminado"),
            key=lambda item: item["entrega"] or "9999",
        )[:5]
        return jsonify(resumen=models.resumen(), recientes=orders, proximas=upcoming)

    @staticmethod
    @bp.get("/admin/pedidos")
    def admin_orders():
        _, error = APIController._require_user(owner=True)
        if error:
            return error
        state = request.args.get("estado", "")
        orders = [item for item in models.PEDIDOS if not state or item["estado"] == state]
        return jsonify(pedidos=sorted(orders, key=lambda item: -item["id"]), estado=state)

    @staticmethod
    @bp.get("/admin/clientes")
    def admin_customers():
        _, error = APIController._require_user(owner=True)
        if error:
            return error
        return jsonify(clientes=models.CLIENTES)

    @staticmethod
    @bp.get("/admin/catalogo")
    def admin_catalog():
        _, error = APIController._require_user(owner=True)
        if error:
            return error
        return jsonify(productos=models.CATALOGO, categorias=models.CATEGORIAS)

    @staticmethod
    @bp.get("/admin/conversacion/<path:correo>/mensajes")
    def owner_messages(correo):
        _, error = APIController._require_user(owner=True)
        if error:
            return error
        after_id = request.args.get("desde", default=0, type=int)
        if after_id is None or after_id < 0:
            return jsonify(error="El identificador debe ser un entero no negativo."), 400
        return jsonify(models.mensajes_chat(correo, after_id))
