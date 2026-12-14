import re
import json
import urllib.error
import urllib.request
from flask import Blueprint, render_template, request, redirect, url_for, session, flash
from werkzeug.security import check_password_hash, generate_password_hash
from flask import current_app
import models


def _producto_pendiente():
    producto_id = request.values.get("producto_id", type=int)
    if producto_id is None:
        return None
    return next((p["id"] for p in models.CATALOGO if p["id"] == producto_id), None)


def _autenticar_duena(correo, clave):
    if not correo or not clave:
        return None, "invalid"
    solicitud = urllib.request.Request(
        current_app.config["OWNER_AUTH_URL"],
        data=json.dumps({"email": correo, "password": clave}).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(solicitud, timeout=5) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))
            if (not isinstance(datos, dict)
                    or not isinstance(datos.get("email"), str)
                    or not isinstance(datos.get("nombre"), str)
                    or not datos["email"].strip() or not datos["nombre"].strip()):
                return None, "service"
            return datos, None
    except urllib.error.HTTPError as error:
        if error.code == 401:
            return None, "invalid"
        return None, "service"
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError):
        return None, "service"


class AuthController:
    """Inicio de sesión, registro y cierre de sesión."""
    bp = Blueprint("auth", __name__)

    @staticmethod
    def es_dueno(correo):
        return correo.lower() in models.CORREOS_DUENOS

    @staticmethod
    @bp.route("/login", methods=["GET", "POST"])
    def login():
        producto_id = _producto_pendiente()
        if request.method == "POST":
            correo = request.form.get("correo", "").strip().lower()
            clave = request.form.get("clave", "")
            u = models.USUARIOS.get(correo)
            if correo in models.CORREOS_DUENOS:
                duena, error = _autenticar_duena(correo, clave)
                if duena and duena["email"].strip().lower() == correo:
                    session.clear()
                    session.update(
                        correo=duena["email"], nombre=duena["nombre"], dueno=True,
                        telefono=duena.get("telefono", ""), foto=duena.get("foto", ""))
                    return redirect(url_for("admin.panel"))
                if error == "service":
                    flash("No se pudo verificar el acceso privado. Confirma que Spring Boot esté iniciado.")
                else:
                    flash("Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.")
                return render_template("auth/login.html", correo=correo,
                                       producto_id=producto_id or "")
            if u and check_password_hash(u["hash"], clave):
                session.clear()
                cliente = next((c for c in models.CLIENTES if c["correo"] == correo), {})
                session.update(correo=correo, nombre=u["nombre"],
                               dueno=False,
                               foto=cliente.get("foto", ""))
                if producto_id:
                    return redirect(url_for("cuenta.solicitud", producto_id=producto_id))
                return redirect(url_for("cliente.inicio"))
            if u is None:
                duena, error = _autenticar_duena(correo, clave)
                if duena and duena["email"].strip().lower() == correo:
                    session.clear()
                    session.update(
                        correo=duena["email"], nombre=duena["nombre"], dueno=True,
                        telefono=duena.get("telefono", ""), foto=duena.get("foto", ""))
                    return redirect(url_for("admin.panel"))
                if error == "service":
                    flash("No se pudo verificar el acceso privado. Confirma que Spring Boot esté iniciado.")
                else:
                    flash("Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.")
            else:
                flash("Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.")
        return render_template("auth/login.html", correo=request.form.get("correo", ""),
                               producto_id=producto_id or "")

    @staticmethod
    @bp.route("/registro", methods=["GET", "POST"])
    def registro():
        producto_id = _producto_pendiente()
        if request.method == "POST":
            nombre = request.form.get("nombre", "").strip()
            correo = request.form.get("correo", "").strip().lower()
            clave = request.form.get("clave", "")
            if not nombre or len(nombre) > 100:
                flash("Ingresa tu nombre completo (máximo 100 caracteres).")
            elif (len(correo) > 254
                  or not re.fullmatch(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+", correo)):
                flash("Ingresa un correo electrónico válido.")
            elif len(clave) < 6 or len(clave) > 128:
                flash("La contraseña debe tener entre 6 y 128 caracteres.")
            elif correo in models.USUARIOS or correo in models.CORREOS_DUENOS:
                flash("Este correo ya está registrado.")
            else:  # los registros públicos siempre son clientes
                models.USUARIOS[correo] = {"nombre": nombre,
                                           "hash": generate_password_hash(clave)}
                models.CLIENTES.append(dict(nombre=nombre, correo=correo, telefono=""))
                models.guardar_datos()
                flash("Cuenta creada. Ya puedes iniciar sesión.")
                return redirect(url_for("auth.login", producto_id=producto_id)
                                if producto_id else url_for("auth.login"))
        return render_template("auth/registro.html", nombre=request.form.get("nombre", ""),
                               correo=request.form.get("correo", ""),
                               producto_id=producto_id or "")

    @staticmethod
    @bp.route("/salir")
    def salir():
        session.clear()
        return redirect(url_for("cliente.inicio"))
