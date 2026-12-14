import json
import urllib.error
import urllib.request
from flask import current_app


class OwnerApiError(RuntimeError):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def post_owner_api(endpoint, payload):
    url = f"{current_app.config['OWNER_API_BASE_URL'].rstrip('/')}/{endpoint.lstrip('/')}"
    solicitud = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(solicitud, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        try:
            body = json.loads(error.read().decode("utf-8"))
            message = body.get("error", body.get("message", "No se pudo completar la solicitud."))
        except (json.JSONDecodeError, UnicodeDecodeError):
            message = "No se pudo completar la solicitud."
        raise OwnerApiError(error.code, message) from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise OwnerApiError(
            503, "No se pudo conectar con el servicio de la cuenta de la dueña."
        ) from error
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise OwnerApiError(502, "El servicio de la cuenta devolvió una respuesta inválida.") from error

    if not isinstance(data, dict):
        raise OwnerApiError(502, "El servicio de la cuenta devolvió una respuesta inválida.")
    return data
