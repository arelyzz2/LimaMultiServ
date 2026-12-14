import os
import re
import uuid
from flask import Blueprint, current_app, flash, redirect, render_template, request, session, url_for
from werkzeug.utils import secure_filename
import models

EXTENSIONES_IMAGEN = {"jpg", "jpeg", "png", "webp"}
COLORES_PERSONALIZADOS = {
    "#800020", "#7b2d3e", "#c5a253", "#ffffff", "#000000",
    "#1e4b7a", "#176b4d", "#8b5a2b", "#d9c7a2", "#808080",
}


def _producto_seleccionado(producto_id_txt):
    try:
        producto_id = int(producto_id_txt)
    except (TypeError, ValueError):
        return None
    return next((p for p in models.CATALOGO if p["id"] == producto_id), None)


def _guardar_adjuntos(pedido_id, campos):
    pendientes = []
    for campo, etiqueta in campos:
        archivo = request.files.get(campo)
        if not archivo or not archivo.filename:
            continue
        extension = secure_filename(archivo.filename).rsplit(".", 1)
        if len(extension) != 2 or extension[1].lower() not in EXTENSIONES_IMAGEN:
            raise ValueError("Las imágenes deben estar en formato JPG, PNG o WEBP.")
        pendientes.append((etiqueta, extension[1].lower(), archivo))

    carpeta_relativa = os.path.join("pedidos", str(pedido_id))
    carpeta = os.path.join(current_app.config["UPLOAD_FOLDER"], carpeta_relativa)
    os.makedirs(carpeta, exist_ok=True)
    adjuntos = []
    for etiqueta, extension, archivo in pendientes:
        nombre_archivo = f"{uuid.uuid4().hex}.{extension}"
        archivo.save(os.path.join(carpeta, nombre_archivo))
        adjuntos.append({
            "etiqueta": etiqueta,
            "filename": os.path.join(carpeta_relativa, nombre_archivo).replace("\\", "/"),
        })
    return adjuntos


def _cantidad():
    try:
        cantidad = int(request.form.get("cantidad", "1"))
    except ValueError:
        return None
    return cantidad if 1 <= cantidad <= 1000 else None


class ClienteController:
    """Página pública: se puede ver sin iniciar sesión."""
    bp = Blueprint("cliente", __name__)

    @staticmethod
    @bp.route("/")
    def inicio():
        return render_template(
            "cliente/inicio.html",
            categorias=models.CATEGORIAS,
            busqueda=request.args.get("q", "").strip(),
        )

    @staticmethod
    @bp.route("/catalogo")
    def catalogo():
        categoria = request.args.get("categoria", "").strip()
        busqueda = request.args.get("q", "").strip()
        categorias = [nombre for nombre, _ in models.CATEGORIAS]
        if categoria not in categorias:
            categoria = ""

        productos = list(models.CATALOGO)
        if categoria:
            productos = [p for p in productos if p["categoria"] == categoria]
        if busqueda:
            termino = busqueda.casefold()
            productos = [
                p for p in productos
                if termino in " ".join(
                    (p["nombre"], p["categoria"], p["descripcion"])).casefold()
            ]

        return render_template(
            "cliente/catalogo.html",
            categorias=categorias,
            productos=productos,
            categoria=categoria,
            busqueda=busqueda,
            precio=models.precio_txt,
        )

    @staticmethod
    @bp.route("/nuestra-historia")
    def nuestra_historia():
        return render_template("cliente/nuestra_historia.html")

    @staticmethod
    @bp.route("/pedido-normal", methods=["POST"])
    def pedido_normal():
        if "correo" not in session or session.get("dueno"):
            flash("Inicia sesión con una cuenta de cliente para solicitar un pedido.")
            return redirect(url_for("auth.login"))
        producto = _producto_seleccionado(request.form.get("producto_id", ""))
        if producto is None:
            flash("Selecciona un producto disponible del catálogo.")
            return redirect(url_for("cuenta.solicitud"))
        cantidad = _cantidad()
        if cantidad is None:
            flash("La cantidad debe estar entre 1 y 1000.")
            return redirect(url_for("cuenta.solicitud", producto_id=producto["id"]))

        pedido_id = models.nuevo_id(models.PEDIDOS)
        pedido = dict(
            id=pedido_id,
            cliente=session["nombre"],
            correo=session["correo"],
            tipo=models.CATEGORIA_PEDIDO.get(producto["categoria"], "Otra prenda"),
            producto=producto["nombre"],
            cantidad=cantidad,
            entrega=None,
            estado="Pendiente",
            detalle=f"Pedido normal del catálogo. Cantidad: {cantidad}.",
            adjuntos=[],
        )
        models.PEDIDOS.append(pedido)
        models.guardar_datos()
        flash("Tu pedido del catálogo fue registrado.")
        return redirect(url_for("cuenta.pedidos"))

    @staticmethod
    @bp.route("/pedido-personalizado", methods=["POST"])
    def pedido_personalizado():
        if "correo" not in session or session.get("dueno"):
            flash("Inicia sesión con una cuenta de cliente para personalizar un pedido.")
            return redirect(url_for("auth.login"))

        cantidad = _cantidad()
        if cantidad is None:
            flash("La cantidad debe estar entre 1 y 1000.")
            return redirect(url_for("cuenta.personalizar"))

        tipo = request.form.get("tipo", "").strip()
        tipos_validos = {"Capa patronal", "Banda de honor", "Bandera", "Banderola", "Otra prenda"}
        if tipo not in tipos_validos:
            flash("Selecciona un tipo de confección válido.")
            return redirect(url_for("cuenta.personalizar"))

        colores = request.form.getlist("colores")
        if any(color not in COLORES_PERSONALIZADOS for color in colores):
            flash("Selecciona colores de la paleta disponible.")
            return redirect(url_for("cuenta.personalizar"))
        if request.form.get("usar_color_personalizado") == "1":
            color_personalizado = request.form.get("color_personalizado", "").strip()
            if not re.fullmatch(r"#[0-9a-fA-F]{6}", color_personalizado):
                flash("Elige un color personalizado válido.")
                return redirect(url_for("cuenta.personalizar"))
            colores.append(color_personalizado.lower())

        descripcion = request.form.get("descripcion", "").strip()
        tela = request.form.get("tela", "").strip()
        medidas = request.form.get("medidas", "").strip()
        acabado = request.form.get("acabado", "").strip()
        if any(len(valor) > limite for valor, limite in (
                (descripcion, 2000), (tela, 100), (medidas, 100), (acabado, 100))):
            flash("Revisa los detalles: uno de los campos supera el máximo permitido.")
            return redirect(url_for("cuenta.personalizar"))

        pedido_id = models.nuevo_id(models.PEDIDOS)
        try:
            adjuntos = _guardar_adjuntos(
                pedido_id, (("diseno", "Diseño del cliente"),
                            ("referencia", "Imagen de referencia")))
        except ValueError as error:
            flash(str(error))
            return redirect(url_for("cuenta.personalizar"))

        detalle = (
            f"Pedido personalizado. Tipo: {tipo}. Cantidad: {cantidad}. "
            f"Tela: {tela}. Medidas: {medidas}. "
            f"Colores: {', '.join(colores) if colores else 'Por coordinar'}. "
            f"Acabado: {acabado}. {descripcion}"
        )
        models.PEDIDOS.append(dict(
            id=pedido_id,
            cliente=session["nombre"],
            correo=session["correo"],
            tipo="Prenda personalizada",
            producto="",
            cantidad=cantidad,
            entrega=None,
            estado="Pendiente",
            detalle=detalle,
            adjuntos=adjuntos,
        ))
        monto, base_monto, detalles = models.cotizar(
            pedido_id, cantidad, tipo, tela=tela, medidas=medidas,
            acabado=acabado, descripcion=descripcion,
        )
        models.guardar_cotizacion(pedido_id, monto, base_monto, detalles)
        models.guardar_datos()
        flash("Recibimos tu pedido personalizado y sus referencias.")
        return redirect(url_for("cuenta.pedidos"))
