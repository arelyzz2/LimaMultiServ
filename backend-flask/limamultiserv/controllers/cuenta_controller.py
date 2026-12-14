from functools import wraps
import os
import uuid
from flask import (Blueprint, abort, current_app, flash, jsonify, redirect, render_template,
                   request, send_from_directory, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename
import models
from contact_info import normalizar_correo, normalizar_telefono

EXTENSIONES_FOTO = {"jpg", "jpeg", "png", "webp"}


def solo_cliente(vista):
    @wraps(vista)
    def envoltura(*args, **kwargs):
        if "correo" not in session:
            return redirect(url_for("auth.login"))
        if session.get("dueno"):
            return redirect(url_for("admin.panel"))
        return vista(*args, **kwargs)
    return envoltura


def _pedidos_cliente(correo):
    return sorted(
        (p for p in models.PEDIDOS if p.get("correo") == correo),
        key=lambda p: -p["id"])


class CuentaController:
    """Panel personal y perfil de los clientes."""
    bp = Blueprint("cuenta", __name__, url_prefix="/cuenta")

    @staticmethod
    @bp.route("/")
    @solo_cliente
    def panel():
        correo = session["correo"]
        cliente = next((c for c in models.CLIENTES if c["correo"] == correo), None)
        if cliente is None:
            abort(404)
        pedidos = _pedidos_cliente(correo)
        return render_template("cuenta/panel.html", cliente=cliente, pedidos=pedidos[:5],
                               total=len(pedidos),
                               pendientes=sum(p["estado"] == "Pendiente" for p in pedidos))

    @staticmethod
    @bp.route("/pedidos")
    @solo_cliente
    def pedidos():
        return render_template("cuenta/pedidos.html",
                               pedidos=_pedidos_cliente(session["correo"]),
                               cotizaciones={
                                   p["id"]: models.cotizacion_pedido(p["id"])
                                   for p in _pedidos_cliente(session["correo"])
                               })

    @staticmethod
    @bp.route("/solicitud")
    @solo_cliente
    def solicitud():
        producto_id = request.args.get("producto_id", type=int)
        producto = next((p for p in models.CATALOGO if p["id"] == producto_id), None)
        if producto_id is not None and producto is None:
            flash("El producto seleccionado ya no está disponible.")
            return redirect(url_for("cuenta.solicitud"))
        tipo_producto = (models.CATEGORIA_PEDIDO.get(producto["categoria"], "Otra prenda")
                         if producto else "")
        return render_template("cuenta/solicitud.html", producto=producto,
                               productos=models.CATALOGO,
                               tipo_producto=tipo_producto, precio=models.precio_txt)

    @staticmethod
    @bp.route("/personalizar")
    @solo_cliente
    def personalizar():
        return render_template("cuenta/personalizar.html")

    @staticmethod
    @bp.route("/perfil", methods=["GET", "POST"])
    @solo_cliente
    def perfil():
        correo = session["correo"]
        cliente = next((c for c in models.CLIENTES if c["correo"] == correo), None)
        usuario = models.USUARIOS.get(correo)
        if cliente is None or usuario is None:
            abort(404)

        nombre = request.form.get("nombre", cliente["nombre"]).strip()
        correo_form = request.form.get("correo", correo).strip().lower()
        telefono_form = request.form.get("telefono", cliente.get("telefono", "")).strip()
        correo_nuevo = normalizar_correo(correo_form)
        telefono = normalizar_telefono(telefono_form)
        if request.method == "POST":
            foto = request.files.get("foto")
            extension_foto = None
            if foto and foto.filename:
                partes = secure_filename(foto.filename).rsplit(".", 1)
                if len(partes) != 2 or partes[1].lower() not in EXTENSIONES_FOTO:
                    flash("La foto debe estar en formato JPG, PNG o WEBP.")
                    return render_template("cuenta/perfil.html", cliente=cliente,
                                           nombre=nombre, correo=correo_form,
                                           telefono=telefono_form)
                extension_foto = partes[1].lower()

            clave_actual = request.form.get("clave_actual", "")
            clave_nueva = request.form.get("clave_nueva", "")
            confirmar_clave = request.form.get("confirmar_clave", "")
            if not nombre or len(nombre) > 100:
                flash("Ingresa tu nombre completo (máximo 100 caracteres).")
            elif correo_nuevo is None:
                flash("Ingresa un correo electrónico válido.")
            elif correo_nuevo != correo and (
                    correo_nuevo in models.USUARIOS or correo_nuevo in models.CORREOS_DUENOS):
                flash("Ese correo ya está asociado a otra cuenta.")
            elif telefono is None or len(telefono_form) > 30:
                flash("Ingresa un teléfono válido con código de país.")
            elif (correo_nuevo != correo or clave_nueva) and not check_password_hash(
                    usuario["hash"], clave_actual):
                flash("La contraseña actual no es correcta.")
            elif clave_nueva and not 6 <= len(clave_nueva) <= 128:
                flash("La nueva contraseña debe tener entre 6 y 128 caracteres.")
            elif clave_nueva != confirmar_clave:
                flash("La nueva contraseña y su confirmación no coinciden.")
            else:
                foto_anterior = cliente.get("foto", "")
                if extension_foto:
                    carpeta = current_app.config["PROFILE_UPLOAD_FOLDER"]
                    os.makedirs(carpeta, exist_ok=True)
                    nombre_foto = f"{uuid.uuid4().hex}.{extension_foto}"
                    foto.save(os.path.join(carpeta, nombre_foto))
                    cliente["foto"] = f"perfiles/{nombre_foto}"
                cliente["nombre"] = nombre
                cliente["telefono"] = telefono
                usuario["nombre"] = nombre
                if correo_nuevo != correo:
                    del models.USUARIOS[correo]
                    models.USUARIOS[correo_nuevo] = usuario
                    cliente["correo"] = correo_nuevo
                    for pedido in models.PEDIDOS:
                        if pedido.get("correo") == correo:
                            pedido["correo"] = correo_nuevo
                    models.actualizar_correo_chat(correo, correo_nuevo)
                    models.borrar_codigos_recuperacion_usuario(correo)
                if clave_nueva:
                    usuario["hash"] = generate_password_hash(clave_nueva)
                for pedido in models.PEDIDOS:
                    if pedido.get("correo") == correo_nuevo:
                        pedido["cliente"] = nombre
                session["nombre"] = nombre
                session["correo"] = correo_nuevo
                session["foto"] = cliente.get("foto", "")
                models.guardar_datos()
                if extension_foto and foto_anterior:
                    ruta_anterior = os.path.join(current_app.config["UPLOAD_FOLDER"], foto_anterior)
                    if (foto_anterior.startswith("perfiles/")
                            and os.path.commonpath((current_app.config["PROFILE_UPLOAD_FOLDER"],
                                                    os.path.abspath(ruta_anterior)))
                            == os.path.abspath(current_app.config["PROFILE_UPLOAD_FOLDER"])
                            and os.path.isfile(ruta_anterior)):
                        os.remove(ruta_anterior)
                flash("Tu perfil se actualizó correctamente.")
                return redirect(url_for("cuenta.perfil"))

        return render_template("cuenta/perfil.html", cliente=cliente, nombre=nombre,
                               correo=correo_form, telefono=telefono_form)

    @staticmethod
    @bp.route("/avatar/<path:filename>")
    def avatar(filename):
        if "correo" not in session:
            abort(404)
        if session.get("dueno"):
            permitida = session.get("foto", "")
        else:
            cliente = next((c for c in models.CLIENTES
                            if c["correo"] == session["correo"]), None)
            permitida = cliente.get("foto", "") if cliente else ""
        if not permitida or filename != permitida:
            abort(404)
        return send_from_directory(current_app.config["UPLOAD_FOLDER"], filename,
                                   as_attachment=False)

    @staticmethod
    @bp.route("/chat")
    @solo_cliente
    def chat():
        return render_template("cuenta/chat.html")

    @staticmethod
    @bp.route("/chat/mensajes", methods=["GET", "POST"])
    @solo_cliente
    def chat_mensajes():
        if request.method == "POST":
            if request.is_json:
                datos = request.get_json()
                if not isinstance(datos, dict):
                    return jsonify(error="El cuerpo del mensaje debe ser un objeto JSON."), 400
                mensaje = datos.get("mensaje", "")
            else:
                mensaje = request.form.get("mensaje", "")
            if not isinstance(mensaje, str) or not mensaje.strip() or len(mensaje) > 2000:
                return jsonify(error="Escribe un mensaje de hasta 2000 caracteres."), 400
            mensaje = mensaje.strip()
            ident = models.guardar_mensaje_chat(session["correo"], "cliente", mensaje)
            return jsonify(models.mensajes_chat(session["correo"], ident - 1)[0]), 201

        desde_id = request.args.get("desde", default=0, type=int)
        if desde_id is None or desde_id < 0:
            abort(400)
        return jsonify(models.mensajes_chat(session["correo"], desde_id))
