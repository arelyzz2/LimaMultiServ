import os
import sqlite3
import tempfile
import unittest
from io import BytesIO
from unittest.mock import patch

import models
from app import crear_app
from werkzeug.security import generate_password_hash
from werkzeug.security import check_password_hash


class OrderAndChatFlowsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.database = os.path.join(self.temp.name, "test.sqlite3")
        self.uploads = os.path.join(self.temp.name, "uploads")
        models.USUARIOS.clear()
        models.USUARIOS["cliente@example.com"] = {
            "nombre": "Cliente de prueba",
            "hash": generate_password_hash("test-password"),
        }
        models.CLIENTES[:] = [
            {"nombre": "Cliente de prueba", "correo": "cliente@example.com",
             "telefono": "", "foto": ""}
        ]
        models.PEDIDOS.clear()
        models.CATALOGO[:] = [
            dict(
                id=1, nombre="Capa de prueba", categoria="Capas patronales",
                precio=10, imagen="capas.jpg", destacado=True, descripcion="Prueba"
            ),
            dict(
                id=2, nombre="Banda de prueba", categoria="Bandas de honor",
                precio=20, imagen="bandas.jpg", destacado=True, descripcion="Prueba"
            ),
        ]
        self.app = crear_app({
            "TESTING": True,
            "SECRET_KEY": "test-key-not-for-production",
            "DATABASE_PATH": self.database,
            "UPLOAD_FOLDER": self.uploads,
            "PROFILE_UPLOAD_FOLDER": os.path.join(self.uploads, "perfiles"),
            "OWNER_AUTH_URL": "http://127.0.0.1:8080/api/auth/owner/login",
        })
        self.client = self.app.test_client()
        with self.client.session_transaction() as user_session:
            user_session.update(
                correo="cliente@example.com", nombre="Cliente de prueba", dueno=False)

    def tearDown(self):
        self.temp.cleanup()

    def test_standard_order_saves_selected_product_and_quantity(self):
        response = self.client.post(
            "/pedido-normal", data={"producto_id": "1", "cantidad": "3"})

        self.assertEqual(response.status_code, 302)
        order = models.PEDIDOS[-1]
        self.assertEqual(order["producto"], "Capa de prueba")
        self.assertEqual(order["cantidad"], 3)
        self.assertEqual(order["adjuntos"], [])

    def test_customer_can_open_both_order_forms_and_chat(self):
        home = self.client.get("/")
        normal = self.client.get("/cuenta/solicitud")
        personalized = self.client.get("/cuenta/personalizar")
        chat = self.client.get("/cuenta/chat")

        self.assertIn(b"Personalizar un pedido", home.data)
        self.assertIn(b"Pedir del cat\xc3\xa1logo", home.data)
        self.assertNotIn(b"Consultar mis pedidos", home.data)
        self.assertNotIn(b"Chatear con la due\xc3\xb1a", home.data)
        self.assertEqual(normal.status_code, 200)
        self.assertEqual(normal.data.count(b"<button"), 2)
        self.assertIn(b"Regresar al anterior", normal.data)
        self.assertNotIn(b"Ir a pedido personalizado", normal.data)
        self.assertEqual(personalized.status_code, 200)
        self.assertEqual(personalized.data.count(b"<button"), 2)
        self.assertIn(b"color-personalizado", personalized.data)
        self.assertIn(b"Regresar al anterior", personalized.data)
        self.assertEqual(chat.status_code, 200)
        self.assertIn(b"wa-chat-header", chat.data)

    def test_catalog_is_a_separate_page_with_category_filters(self):
        home = self.client.get("/")
        catalog = self.client.get("/catalogo")
        filtered = self.client.get("/catalogo?categoria=Bandas%20de%20honor")
        story = self.client.get("/nuestra-historia")

        self.assertIn(b"href=\"/catalogo\"", home.data)
        self.assertNotIn(b"Capa de prueba", home.data)
        self.assertIn(b"Capa de prueba", catalog.data)
        self.assertIn(b"Banda de prueba", catalog.data)
        self.assertIn(b"Banda de prueba", filtered.data)
        self.assertNotIn(b"Capa de prueba", filtered.data)
        self.assertEqual(story.status_code, 200)
        self.assertIn(b"Nuestra historia", story.data)
        self.assertIn(b"Volver al inicio", story.data)
        for image in (
                "capa-santa-rosa.png", "estandarte-senor-huanca.png",
                "estandarte-apurimac.png", "bandas-honor.png",
                "estandarte-ceba.png", "capa-patronal-dorada.png"):
            self.assertIn(image.encode(), catalog.data)

    def test_profile_photo_uses_separate_directory_and_can_be_served(self):
        response = self.client.post(
            "/cuenta/perfil",
            data={
                "nombre": "Cliente de prueba",
                "telefono": "",
                "foto": (BytesIO(b"profile-image"), "profile.png"),
            },
            content_type="multipart/form-data",
        )

        self.assertEqual(response.status_code, 302)
        photo_path = models.CLIENTES[0]["foto"]
        self.assertTrue(photo_path.startswith("perfiles/"))
        served = self.client.get(f"/cuenta/avatar/{photo_path}")
        self.assertEqual(served.status_code, 200)
        self.assertEqual(served.data, b"profile-image")
        served.close()

    def test_customer_can_change_email_and_existing_order_chat_references_follow_it(self):
        models.PEDIDOS[:] = [
            {"id": 1, "cliente": "Cliente de prueba", "correo": "cliente@example.com",
             "tipo": "Capa", "entrega": None, "estado": "Pendiente", "detalle": "",
             "adjuntos": []}
        ]
        models.guardar_mensaje_chat("cliente@example.com", "cliente", "Hola")
        models.guardar_datos()

        response = self.client.post(
            "/cuenta/perfil",
            data={
                "nombre": "Cliente actualizado",
                "correo": "nuevo@example.com",
                "telefono": "",
                "clave_actual": "test-password",
            },
        )

        self.assertEqual(response.status_code, 302)
        self.assertNotIn("cliente@example.com", models.USUARIOS)
        self.assertIn("nuevo@example.com", models.USUARIOS)
        self.assertEqual(models.CLIENTES[0]["correo"], "nuevo@example.com")
        self.assertEqual(models.PEDIDOS[0]["correo"], "nuevo@example.com")
        self.assertEqual(
            models.mensajes_chat("nuevo@example.com")[0]["mensaje"], "Hola")
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["correo"], "nuevo@example.com")

    def test_customer_can_recover_password_with_email_code(self):
        sent_codes = []

        def capture_code(_config, _destination, code):
            sent_codes.append(code)

        with patch(
                "controllers.recovery_controller.enviar_codigo_correo",
                side_effect=capture_code):
            response = self.client.post(
                "/recuperar",
                data={"tipo_cuenta": "cliente", "identificador": "cliente@example.com"},
            )
            self.assertEqual(response.status_code, 200)
            self.assertIn(b"verificaci", response.data.lower())
            self.assertEqual(len(sent_codes), 1)

            response = self.client.post(
                "/recuperar",
                data={
                    "etapa": "verificar",
                    "tipo_cuenta": "cliente",
                    "identificador": "cliente@example.com",
                    "codigo": sent_codes[0],
                    "nueva_password": "nueva-clave-segura",
                    "confirmar_password": "nueva-clave-segura",
                },
            )

        self.assertEqual(response.status_code, 302)
        self.assertTrue(check_password_hash(
            models.USUARIOS["cliente@example.com"]["hash"], "nueva-clave-segura"))

    def test_owner_profile_uses_spring_api_and_updates_session(self):
        with self.client.session_transaction() as user_session:
            user_session.update(
                correo="owner@example.com", nombre="Dueña", dueno=True, telefono="", foto="")
        with patch(
                "controllers.admin_controller.post_owner_api",
                return_value={
                    "email": "new-owner@example.com", "nombre": "Dueña nueva",
                    "telefono": "+51987654321", "foto": "",
                }) as update:
            response = self.client.post(
                "/admin/perfil",
                data={
                    "nombre": "Dueña nueva",
                    "correo": "new-owner@example.com",
                    "telefono": "987654321",
                    "clave_actual": "current-password",
                },
            )

        self.assertEqual(response.status_code, 302)
        self.assertEqual(update.call_args.args[0], "profile")
        self.assertEqual(update.call_args.args[1]["currentEmail"], "owner@example.com")
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["correo"], "new-owner@example.com")
            self.assertEqual(user_session["nombre"], "Dueña nueva")

    def test_custom_order_saves_reference_in_order_specific_folder(self):
        response = self.client.post(
            "/pedido-personalizado",
            data={
                "tipo": "Banderola",
                "cantidad": "2",
                "colores": ["#800020", "#c5a253"],
                "usar_color_personalizado": "1",
                "color_personalizado": "#12abef",
                "descripcion": "Bordado de prueba",
                "referencia": (BytesIO(b"image-bytes"), "referencia.png"),
            },
            content_type="multipart/form-data",
        )

        self.assertEqual(response.status_code, 302)
        order = models.PEDIDOS[-1]
        self.assertEqual(order["tipo"], "Prenda personalizada")
        self.assertEqual(order["cantidad"], 2)
        self.assertIn("Banderola", order["detalle"])
        self.assertIn("#12abef", order["detalle"])
        attachment = order["adjuntos"][0]["filename"]
        self.assertTrue(attachment.startswith(f"pedidos/{order['id']}/"))
        self.assertTrue(os.path.isfile(os.path.join(self.uploads, attachment)))

    def test_chat_is_append_only_and_visible_in_owner_inbox(self):
        models.guardar_mensaje_chat("cliente@example.com", "cliente", "¿Cómo va mi pedido?")
        models.guardar_datos()

        self.assertEqual(models.mensajes_chat("cliente@example.com")[0]["mensaje"],
                         "¿Cómo va mi pedido?")
        with self.client.session_transaction() as user_session:
            user_session["dueno"] = True
        response = self.client.get("/admin/conversaciones")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"cliente@example.com", response.data)
        self.assertEqual(
            self.client.get("/admin/conversacion/cliente@example.com").status_code, 200)

    def test_legacy_local_owner_is_removed_during_migration(self):
        connection = sqlite3.connect(self.database)
        with connection:
            connection.execute(
                "INSERT INTO usuarios(correo, nombre, hash, dueno) VALUES (?, ?, ?, 1)",
                ("admin@limamultiserv.pe", "Demo", "legacy-hash"),
            )
        connection.close()

        models.iniciar_base_datos(self.database)

        self.assertNotIn("admin@limamultiserv.pe", models.USUARIOS)
        connection = sqlite3.connect(self.database)
        with connection:
            self.assertEqual(
                connection.execute(
                    "SELECT COUNT(*) FROM usuarios WHERE dueno = 1").fetchone()[0],
                0,
            )
        connection.close()

    def test_owner_session_only_comes_from_spring_authentication(self):
        with patch(
                "controllers.auth_controller._autenticar_duena",
                return_value=({"email": "owner@example.com", "nombre": "Dueña"}, None)):
            response = self.client.post(
                "/login", data={"correo": "owner@example.com", "clave": "valid"})

        self.assertEqual(response.status_code, 302)
        with self.client.session_transaction() as user_session:
            self.assertTrue(user_session["dueno"])
            self.assertEqual(user_session["correo"], "owner@example.com")

    def test_personalized_order_creates_automatic_quote(self):
        response = self.client.post(
            "/pedido-personalizado",
            data={
                "tipo": "Capa patronal",
                "cantidad": "2",
                "tela": "terciopelo",
                "medidas": "1.20 x 0.80 m",
                "acabado": "Bordado dorado",
                "descripcion": "Prueba de cotización",
            },
        )

        self.assertEqual(response.status_code, 302)
        pedido = models.PEDIDOS[-1]
        cotizacion = models.cotizacion_pedido(pedido["id"])
        self.assertIsNotNone(cotizacion)
        self.assertGreater(cotizacion["monto"], 0)
        self.assertEqual(cotizacion["estado"], "Pendiente")

    def test_customer_can_register_payment_and_owner_can_confirm_it(self):
        models.PEDIDOS[:] = [
            {"id": 1, "cliente": "Cliente de prueba", "correo": "cliente@example.com",
             "tipo": "Capa", "entrega": None, "estado": "Pendiente", "detalle": "",
             "adjuntos": []}
        ]
        response = self.client.post(
            "/cuenta/pedidos/1/pagos",
            data={
                "monto": "150.50",
                "metodo": "Yape",
                "referencia": "YAPE-123",
                "comprobante": (BytesIO(b"payment-proof"), "comprobante.jpg"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 302)
        pago = models.pagos_pedido(1)[0]
        self.assertEqual(pago["estado"], "Pendiente")
        self.assertTrue(pago["comprobante"].startswith("pagos/1/"))

        with self.client.session_transaction() as user_session:
            user_session.clear()
            user_session.update(
                correo="owner@example.com", nombre="Dueña", dueno=True)
        response = self.client.post(
            f"/admin/pagos/{pago['id']}/confirmar")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(models.pagos_pedido(1)[0]["estado"], "Confirmado")

    def test_inventory_rejects_negative_stock_and_reports_low_stock(self):
        item_id = models.guardar_item_inventario("Hilo dorado", "carrete", 2, 5)
        with self.assertRaises(ValueError):
            models.movimiento_inventario(item_id, "Salida", 3, "Exceso")
        models.movimiento_inventario(item_id, "Salida", 1, "Confección")
        items = models.inventario()
        item = next(item for item in items if item["id"] == item_id)
        self.assertEqual(item["stock"], 1)
        self.assertLessEqual(item["stock"], item["minimo"])


if __name__ == "__main__":
    unittest.main()
