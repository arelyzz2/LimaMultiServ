import re


_CORREO = re.compile(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+")


def normalizar_correo(value):
    correo = (value or "").strip().lower()
    return correo if len(correo) <= 254 and _CORREO.fullmatch(correo) else None


def normalizar_telefono(value):
    if not value or not value.strip():
        return ""
    digitos = re.sub(r"\D", "", value)
    if len(digitos) == 9 and digitos.startswith("9"):
        digitos = "51" + digitos
    if not 8 <= len(digitos) <= 15:
        return None
    return f"+{digitos}"


def normalizar_contacto(value):
    if not value or not value.strip():
        return None, None
    value = value.strip()
    if "@" in value:
        return "email", normalizar_correo(value)
    return "telefono", normalizar_telefono(value)
