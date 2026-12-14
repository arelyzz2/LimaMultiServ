import math
import os
import uuid
from functools import wraps
from flask import (Blueprint, abort, current_app, flash, redirect, render_template,
                   request, send_from_directory, session, url_for)
from werkzeug.utils import secure_filename
import models


EXTENSIONES_COMPROBANTE = {"jpg", "jpeg", "png", "pdf", "webp"}


def solo_dueno(vista):
    @wraps(vista)
    def envoltura(*args, **kwargs):
        if not session.get("dueno"):
            abort(403)
        return vista(*args, **kwargs)
    return envoltura


def solo_cliente(vista):
    @wraps(vista)
    def envoltura(*args, **kwargs):
        if "correo" not in session or session.get("dueno"):
            abort(403)
        return vista(*args, **kwargs)
    return envoltura


def pedido_cliente(pid):
    pedido = next((p for p in models.PEDIDOS if p["id"] == pid), None)
    if pedido is None or pedido.get("correo") != session["correo"]:
        abort(404)
    return pedido


class OperacionesController:
    bp = Blueprint("operaciones", __name__)

    @staticmethod
    @bp.route("/admin/pedidos/<int:pid>/cotizacion", methods=["GET", "POST"])
    @solo_dueno
    def cotizacion_admin(pid):
        pedido = next((p for p in models.PEDIDOS if p["id"] == pid), None)
        if pedido is None:
            abort(404)
        if request.method == "POST":
            try:
                monto = float(request.form.get("monto", ""))
            except (TypeError, ValueError):
                monto = -1
            if not math.isfinite(monto) or monto <= 0:
                flash("Ingresa un monto válido mayor que cero.")
            else:
                modelos = pedido.get("detalle", "")
                models.guardar_cotizacion(
                    pid, monto, monto,
                    f"{modelos}\nCotización administrada para el pedido #{pid}.",
                )
                flash("Cotización registrada y enviada a revisión del cliente.")
                return redirect(url_for("operaciones.cotizacion_admin", pid=pid))
        cotizacion = models.cotizacion_pedido(pid)
        if cotizacion is None:
            monto, base, detalles = models.cotizar(
                pid,
                pedido.get("cantidad", 1),
                pedido.get("tipo", "").replace("Prenda personalizada", "Otra prenda"),
                descripcion=pedido.get("detalle", ""),
            )
            cotizacion = {"monto": monto, "base_monto": base, "detalles": detalles,
                          "estado": "Sin registrar"}
        return render_template("admin/cotizacion.html", p=pedido, cotizacion=cotizacion)

    @staticmethod
    @bp.route("/cuenta/pedidos/<int:pid>/cotizacion/<estado>", methods=["POST"])
    @solo_cliente
    def responder_cotizacion(pid, estado):
        pedido_cliente(pid)
        estado = {"aprobar": "Aprobada", "rechazar": "Rechazada"}.get(estado)
        if estado is None:
            abort(400)
        try:
            models.responder_cotizacion(pid, estado)
        except ValueError as error:
            flash(str(error))
        else:
            flash("Tu decisión sobre la cotización fue registrada.")
        return redirect(url_for("cuenta.pedidos"))

    @staticmethod
    @bp.route("/cuenta/pedidos/<int:pid>/pagos", methods=["GET", "POST"])
    @solo_cliente
    def pago_cliente(pid):
        pedido = pedido_cliente(pid)
        if request.method == "POST":
            try:
                monto = float(request.form.get("monto", ""))
            except (TypeError, ValueError):
                monto = -1
            metodo = request.form.get("metodo", "").strip()
            referencia = request.form.get("referencia", "").strip()
            if not math.isfinite(monto) or monto <= 0:
                flash("Ingresa un monto válido.")
                return render_template("cuenta/pagos.html", p=pedido,
                                       pagos=models.pagos_pedido(pid))
            if metodo not in {"Transferencia", "Yape", "Plin", "Depósito"}:
                flash("Selecciona un método de pago válido.")
                return render_template("cuenta/pagos.html", p=pedido,
                                       pagos=models.pagos_pedido(pid))
            comprobante = ""
            archivo = request.files.get("comprobante")
            if archivo and archivo.filename:
                partes = secure_filename(archivo.filename).rsplit(".", 1)
                if len(partes) != 2 or partes[1].lower() not in EXTENSIONES_COMPROBANTE:
                    flash("El comprobante debe ser JPG, PNG, WEBP o PDF.")
                    return render_template("cuenta/pagos.html", p=pedido,
                                           pagos=models.pagos_pedido(pid))
                carpeta = os.path.join(current_app.config["UPLOAD_FOLDER"], "pagos", str(pid))
                os.makedirs(carpeta, exist_ok=True)
                nombre = f"{uuid.uuid4().hex}.{partes[1].lower()}"
                archivo.save(os.path.join(carpeta, nombre))
                comprobante = f"pagos/{pid}/{nombre}"
            models.registrar_pago(pid, monto, metodo, comprobante, referencia)
            flash("Pago registrado. La dueña deberá confirmar el comprobante.")
            return redirect(url_for("operaciones.pago_cliente", pid=pid))
        return render_template("cuenta/pagos.html", p=pedido,
                               pagos=models.pagos_pedido(pid))

    @staticmethod
    @bp.route("/admin/pagos", methods=["GET"])
    @solo_dueno
    def pagos_admin():
        pagos = []
        for pedido in models.PEDIDOS:
            pagos.extend(models.pagos_pedido(pedido["id"]))
        return render_template("admin/pagos.html", pagos=pagos, pedidos={
            p["id"]: p for p in models.PEDIDOS
        })

    @staticmethod
    @bp.route("/admin/pagos/<int:pago_id>/<estado>", methods=["POST"])
    @solo_dueno
    def cambiar_pago(pago_id, estado):
        estado = {"confirmar": "Confirmado", "rechazar": "Rechazado"}.get(estado)
        if estado is None:
            abort(400)
        models.actualizar_pago(pago_id, estado)
        flash("Estado del pago actualizado.")
        return redirect(url_for("operaciones.pagos_admin"))

    @staticmethod
    @bp.route("/pagos/comprobante/<path:filename>")
    @solo_dueno
    def comprobante(filename):
        return send_from_directory(current_app.config["UPLOAD_FOLDER"], filename,
                                   as_attachment=False)

    @staticmethod
    @bp.route("/admin/pedidos/<int:pid>/produccion", methods=["GET", "POST"])
    @solo_dueno
    def produccion_admin(pid):
        pedido = next((p for p in models.PEDIDOS if p["id"] == pid), None)
        if pedido is None:
            abort(404)
        if request.method == "POST":
            try:
                etapa_id = int(request.form.get("etapa_id", ""))
            except (TypeError, ValueError):
                flash("Etapa no válida.")
                return redirect(url_for("operaciones.produccion_admin", pid=pid))
            try:
                models.actualizar_etapa(
                    etapa_id,
                    request.form.get("responsable", "").strip(),
                    request.form.get("estado", ""),
                    request.form.get("inicio", "").strip(),
                    request.form.get("fin", "").strip(),
                    request.form.get("observaciones", "").strip(),
                )
            except ValueError as error:
                flash(str(error))
            else:
                flash("Avance de producción actualizado.")
            return redirect(url_for("operaciones.produccion_admin", pid=pid))
        models.inicializar_produccion(pid)
        return render_template("admin/produccion.html", p=pedido,
                               etapas=models.etapas_produccion(pid))

    @staticmethod
    @bp.route("/admin/inventario", methods=["GET", "POST"])
    @solo_dueno
    def inventario():
        if request.method == "POST":
            accion = request.form.get("accion")
            try:
                if accion == "crear":
                    stock = float(request.form.get("stock", "0"))
                    minimo = float(request.form.get("minimo", "0"))
                    models.guardar_item_inventario(
                        request.form.get("nombre", "").strip(),
                        request.form.get("unidad", "").strip(),
                        stock,
                        minimo,
                    )
                elif accion == "movimiento":
                    cantidad = float(request.form.get("cantidad", "0"))
                    models.movimiento_inventario(
                        int(request.form.get("item_id", "0")),
                        request.form.get("tipo", ""),
                        cantidad,
                        request.form.get("motivo", "").strip(),
                    )
                else:
                    raise ValueError("Acción no válida.")
            except (TypeError, ValueError) as error:
                flash(str(error))
            else:
                flash("Inventario actualizado.")
            return redirect(url_for("operaciones.inventario"))
        items = models.inventario()
        return render_template("admin/inventario.html", items=items,
                               movimientos=models.movimientos_inventario())

    @staticmethod
    @bp.route("/admin/reportes")
    @solo_dueno
    def reportes():
        return render_template("admin/reportes.html", reporte=models.reporte_operativo())
