import base64
import smtplib
import ssl
from email.message import EmailMessage
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


class RecoveryDeliveryError(RuntimeError):
    pass


def enviar_codigo_correo(config, destination, code):
    host = config.get("SMTP_HOST", "")
    username = config.get("SMTP_USERNAME", "")
    password = config.get("SMTP_APP_PASSWORD", "")
    sender = config.get("SMTP_FROM") or username
    if not all((host, username, password, sender)):
        raise RecoveryDeliveryError(
            "La recuperación por correo no está configurada. Configura Gmail SMTP."
        )

    message = EmailMessage()
    message["Subject"] = "Código para recuperar tu cuenta de LimaMultiServ"
    message["From"] = sender
    message["To"] = destination
    message.set_content(
        f"Tu código de recuperación es {code}. Vence en 10 minutos. "
        "Si no solicitaste este código, ignora este mensaje."
    )
    try:
        with smtplib.SMTP(host, config["SMTP_PORT"], timeout=10) as server:
            server.starttls(context=ssl.create_default_context())
            server.login(username, password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise RecoveryDeliveryError(
            "No se pudo enviar el correo. Revisa la configuración de Gmail SMTP."
        ) from error


def enviar_codigo_sms(config, destination, code):
    account_sid = config.get("TWILIO_ACCOUNT_SID", "")
    auth_token = config.get("TWILIO_AUTH_TOKEN", "")
    from_number = config.get("TWILIO_FROM_NUMBER", "")
    if not all((account_sid, auth_token, from_number)):
        raise RecoveryDeliveryError(
            "La recuperación por SMS no está configurada. Configura Twilio."
        )

    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json"
    body = urlencode({
        "To": destination,
        "From": from_number,
        "Body": f"Código LimaMultiServ: {code}. Vence en 10 minutos.",
    }).encode("utf-8")
    auth = base64.b64encode(f"{account_sid}:{auth_token}".encode("utf-8")).decode("ascii")
    request = Request(
        url,
        data=body,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=10) as response:
            if not 200 <= response.status < 300:
                raise RecoveryDeliveryError("Twilio no pudo enviar el código por SMS.")
    except HTTPError as error:
        raise RecoveryDeliveryError("Twilio no pudo enviar el código por SMS.") from error
    except (URLError, TimeoutError, OSError) as error:
        raise RecoveryDeliveryError(
            "No se pudo conectar con Twilio. Inténtalo nuevamente."
        ) from error
