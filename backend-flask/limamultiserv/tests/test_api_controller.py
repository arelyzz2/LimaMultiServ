import os
import tempfile
import unittest
from werkzeug.security import generate_password_hash

import models
from app import crear_app


class APIControllerTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        models.USUARIOS.clear()
        models.CLIENTES[:] = []
        models.PEDIDOS.clear()
        models.CATALOGO[:] = [
            dict(
                id=1,
                nombre="Capa de prueba",
                categoria="Capas patronales",
                precio=10,
                imagen="capas.jpg",
                destacado=True,
                descripcion="Bordado de prueba",
            ),
            dict(
                id=2,
                nombre="Banda de prueba",
                categoria="Bandas de honor",
                precio=20,
                imagen="bandas.jpg",
                destacado=True,
                descripcion="Confección de prueba",
            ),
        ]
        self.app = crear_app({
            "TESTING": True,
            "SECRET_KEY": "test-key-not-for-production",
            "DATABASE_PATH": os.path.join(self.temp.name, "test.sqlite3"),
            "UPLOAD_FOLDER": os.path.join(self.temp.name, "uploads"),
            "PROFILE_UPLOAD_FOLDER": os.path.join(self.temp.name, "uploads", "perfiles"),
        })
        self.client = self.app.test_client()

    def tearDown(self):
        self.temp.cleanup()

    def test_public_json_endpoints_return_catalog_data(self):
        home = self.client.get("/api/inicio")
        catalog = self.client.get("/api/catalogo?categoria=Bandas%20de%20honor")

        self.assertEqual(home.status_code, 200)
        self.assertIsInstance(home.json["categorias"], list)
        self.assertEqual(catalog.status_code, 200)
        self.assertEqual([item["nombre"] for item in catalog.json["productos"]], ["Banda de prueba"])

    def test_registration_login_and_session_use_json(self):
        registration = self.client.post(
            "/api/auth/register",
            json={
                "nombre": "Cliente de prueba",
                "correo": "cliente@example.com",
                "clave": "test-password",
            },
        )
        login = self.client.post(
            "/api/auth/login",
            json={"correo": "cliente@example.com", "clave": "test-password"},
        )
        session_response = self.client.get("/api/auth/session")

        self.assertEqual(registration.status_code, 201)
        self.assertEqual(login.status_code, 200)
        self.assertFalse(login.json["dueno"])
        self.assertEqual(session_response.json["user"]["correo"], "cliente@example.com")

    def test_customer_chat_json_requires_session_and_accepts_messages(self):
        unauthorized = self.client.get("/api/cuenta/chat/mensajes")
        models.USUARIOS["cliente@example.com"] = {
            "nombre": "Cliente de prueba",
            "hash": generate_password_hash("test-password"),
        }
        models.CLIENTES[:] = [
            {"nombre": "Cliente de prueba", "correo": "cliente@example.com", "telefono": ""}
        ]
        self.client.post(
            "/api/auth/login",
            json={"correo": "cliente@example.com", "clave": "test-password"},
        )
        created = self.client.post(
            "/api/cuenta/chat/mensajes",
            json={"mensaje": "Hola"},
        )

        self.assertEqual(unauthorized.status_code, 401)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json["mensaje"], "Hola")
