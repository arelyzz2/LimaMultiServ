import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from flask import Blueprint, current_app, flash, render_template, request, redirect, url_for
from werkzeug.security import check_password_hash, generate_password_hash
import models
from contact_info import normalizar_contacto
from owner_api import OwnerApiError, post_owner_api
from recovery_delivery import (
    RecoveryDeliveryError,
    enviar_codigo_correo,
    enviar_codigo_sms,
)


class PasswordRecoveryController:
    bp = Blueprint("recuperacion", __name__)

    @staticmethod
    @bp.route("/recuperar", methods=["GET", "POST"])
    def recuperar():
        if request.method == "GET":
            return render_template(
                "auth/recuperar.html",
                etapa="solicitar",
                identificador="",
                tipo_cuenta="cliente",
            )

        etapa = request.form.get("etapa", "solicitar")
        identificador = request.form.get("identificador", "").strip()
        tipo_cuenta = request.form.get("tipo_cuenta", "cliente")
        if etapa == "verificar":
            return PasswordRecoveryController._verificar(
                identificador, tipo_cuenta)
        if tipo_cuenta not in {"cliente", "duena"}:
            flash("Selecciona un tipo de cuenta válido.")
            return render_template(
                "auth/recuperar.html",
                etapa="solicitar",
                identificador=identificador,
                tipo_cuenta="cliente",
            )
        if not identificador or len(identificador) > 254:
            flash("Ingresa el correo o teléfono asociado a tu cuenta.")
            return render_template(
                "auth/recuperar.html",
                etapa="solicitar",
                identificador=identificador,
                tipo_cuenta=tipo_cuenta,
            )

        try:
            if tipo_cuenta == "duena":
                contacto_tipo, contacto = normalizar_contacto(identificador)
                if contacto_tipo and contacto:
                    post_owner_api("recovery/start", {"identifier": contacto})
            else:
                PasswordRecoveryController._iniciar_cliente(identificador)
        except (OwnerApiError, RecoveryDeliveryError) as error:
            flash(error.message if isinstance(error, OwnerApiError) else str(error))
            return render_template(
                "auth/recuperar.html",
                etapa="solicitar",
                identificador=identificador,
                tipo_cuenta=tipo_cuenta,
            )

        flash("Si los datos coinciden con una cuenta, enviaremos un código de verificación.")
        return render_template(
            "auth/recuperar.html",
            etapa="verificar",
            identificador=identificador,
            tipo_cuenta=tipo_cuenta,
        )

    @staticmethod
    def _iniciar_cliente(identificador):
        tipo, contacto = normalizar_contacto(identificador)
        if not tipo or not contacto:
            return
        correo = PasswordRecoveryController._correo_cliente(tipo, contacto)
        if not correo:
            return

        llave = PasswordRecoveryController._llave(tipo, contacto)
        now = datetime.now(timezone.utc)
        existente = models.codigo_recuperacion(llave)
        if existente:
            enviado = datetime.fromisoformat(existente["enviado"])
            if now - enviado < timedelta(seconds=60):
                return

        codigo = f"{secrets.randbelow(100_000_000):08d}"
        models.guardar_codigo_recuperacion(
            llave,
            correo,
            generate_password_hash(codigo),
            (now + timedelta(minutes=10)).isoformat(),
            now.isoformat(),
        )
        try:
            if tipo == "email":
                enviar_codigo_correo(current_app.config, contacto, codigo)
            else:
                enviar_codigo_sms(current_app.config, contacto, codigo)
        except RecoveryDeliveryError:
            models.borrar_codigo_recuperacion(llave)
            raise

    @staticmethod
    def _verificar(identificador, tipo_cuenta):
        codigo = request.form.get("codigo", "").strip()
        nueva = request.form.get("nueva_password", "")
        confirmar = request.form.get("confirmar_password", "")
        if not 6 <= len(nueva) <= 128:
            flash("La nueva contraseña debe tener entre 6 y 128 caracteres.")
        elif nueva != confirmar:
            flash("La nueva contraseña y su confirmación no coinciden.")
        elif tipo_cuenta == "duena":
            try:
                post_owner_api("recovery/finish", {
                    "identifier": identificador,
                    "code": codigo,
                    "nuevaPassword": nueva,
                })
            except OwnerApiError as error:
                flash(error.message)
            else:
                flash("La contraseña se restableció correctamente. Ya puedes iniciar sesión.")
                return redirect(url_for("auth.login"))
        elif tipo_cuenta == "cliente":
            resultado = PasswordRecoveryController._verificar_cliente(
                identificador, codigo, nueva)
            if resultado is not None:
                return resultado
        else:
            flash("El tipo de cuenta no es válido.")

        return render_template(
            "auth/recuperar.html",
            etapa="verificar",
            identificador=identificador,
            tipo_cuenta=tipo_cuenta,
        )

    @staticmethod
    def _verificar_cliente(identificador, codigo, nueva):
        tipo, contacto = normalizar_contacto(identificador)
        if not tipo or not contacto:
            flash("El código no es válido o ha vencido.")
            return
        llave = PasswordRecoveryController._llave(tipo, contacto)
        registro = models.codigo_recuperacion(llave)
        if registro is None:
            flash("El código no es válido o ha vencido.")
            return
        vence = datetime.fromisoformat(registro["vence"])
        if datetime.now(timezone.utc) > vence or registro["intentos"] >= 5:
            models.borrar_codigo_recuperacion(llave)
            flash("El código no es válido o ha vencido.")
            return
        if not check_password_hash(registro["hash"], codigo):
            models.incrementar_intentos_recuperacion(llave)
            flash("El código no es válido o ha vencido.")
            return

        usuario = models.USUARIOS.get(registro["correo"])
        if usuario is None:
            models.borrar_codigo_recuperacion(llave)
            flash("El código no es válido o ha vencido.")
            return
        usuario["hash"] = generate_password_hash(nueva)
        models.guardar_datos()
        models.borrar_codigo_recuperacion(llave)
        flash("La contraseña se restableció correctamente. Ya puedes iniciar sesión.")
        return redirect(url_for("auth.login"))

    @staticmethod
    def _correo_cliente(tipo, contacto):
        if tipo == "email":
            return contacto if contacto in models.USUARIOS else None
        coincidencias = {
            cliente["correo"]
            for cliente in models.CLIENTES
            if cliente.get("correo") in models.USUARIOS
            and normalizar_contacto(cliente.get("telefono", "")) == ("telefono", contacto)
        }
        return next(iter(coincidencias)) if len(coincidencias) == 1 else None

    @staticmethod
    def _llave(tipo, contacto):
        return hashlib.sha256(f"cliente:{tipo}:{contacto}".encode("utf-8")).hexdigest()
