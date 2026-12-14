import os
import secrets
from flask import Flask, render_template
from controllers.auth_controller import AuthController
from controllers.cliente_controller import ClienteController
from controllers.admin_controller import AdminController
from controllers.cuenta_controller import CuentaController
from controllers.recovery_controller import PasswordRecoveryController
from controllers.operaciones_controller import OperacionesController
from controllers.api_controller import APIController
import models


def crear_app(config=None):
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get("FLASK_SECRET_KEY"),
        MAX_CONTENT_LENGTH=10 * 1024 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.environ.get("SESSION_COOKIE_SECURE", "").lower() in {"1", "true", "yes"},
        DATABASE_PATH=os.environ.get(
            "DATABASE_PATH", os.path.join(app.instance_path, "limamultiserv.sqlite3")),
        UPLOAD_FOLDER=os.path.join(app.instance_path, "uploads"),
        PROFILE_UPLOAD_FOLDER=os.path.join(app.instance_path, "uploads", "perfiles"),
        OWNER_AUTH_URL=os.environ.get(
            "OWNER_AUTH_URL", "http://127.0.0.1:8080/api/auth/owner/login"),
        OWNER_API_BASE_URL=os.environ.get(
            "OWNER_API_BASE_URL", "http://127.0.0.1:8080/api/auth/owner"),
        SMTP_HOST=os.environ.get("SMTP_HOST", "smtp.gmail.com"),
        SMTP_PORT=int(os.environ.get("SMTP_PORT", "587")),
        SMTP_USERNAME=os.environ.get("SMTP_USERNAME", ""),
        SMTP_APP_PASSWORD=os.environ.get("SMTP_APP_PASSWORD", ""),
        SMTP_FROM=os.environ.get("SMTP_FROM", ""),
        TWILIO_ACCOUNT_SID=os.environ.get("TWILIO_ACCOUNT_SID", ""),
        TWILIO_AUTH_TOKEN=os.environ.get("TWILIO_AUTH_TOKEN", ""),
        TWILIO_FROM_NUMBER=os.environ.get("TWILIO_FROM_NUMBER", ""),
    )
    if config:
        app.config.update(config)
    if not app.config["SECRET_KEY"]:
        app.config["SECRET_KEY"] = secrets.token_urlsafe(48)
        app.logger.warning(
            "FLASK_SECRET_KEY no está configurada; las sesiones se invalidarán al reiniciar.")
    models.iniciar_base_datos(app.config["DATABASE_PATH"])
    for c in (AuthController, ClienteController, AdminController, CuentaController,
              PasswordRecoveryController, OperacionesController, APIController):
        app.register_blueprint(c.bp)

    @app.template_filter("fecha")
    def fecha(v):
        return f"{v[8:]}/{v[5:7]}/{v[:4]}" if v else "Por coordinar"

    @app.errorhandler(403)
    def prohibido(_):
        return render_template("auth/login.html"), 403
    return app


if __name__ == "__main__":
    crear_app().run(
        debug=os.environ.get("FLASK_DEBUG", "").lower() in {"1", "true", "yes"},
        host=os.environ.get("FLASK_HOST", "127.0.0.1"),
        port=int(os.environ.get("FLASK_PORT", "5000")),
    )
