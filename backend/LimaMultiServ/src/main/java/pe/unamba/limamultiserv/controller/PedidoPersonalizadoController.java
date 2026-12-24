package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Base64;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import pe.unamba.limamultiserv.dto.PedidoRequest;
import pe.unamba.limamultiserv.model.Cliente;
import pe.unamba.limamultiserv.model.Producto;
import pe.unamba.limamultiserv.model.TipoPedido;
import pe.unamba.limamultiserv.repository.ClienteRepository;
import pe.unamba.limamultiserv.repository.ProductoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.service.PedidoService;

@RestController
@RequestMapping("/api/pedido-personalizado")
public class PedidoPersonalizadoController {

    private final ClienteRepository clientes;
    private final ProductoRepository productos;
    private final PedidoService pedidos;

    public PedidoPersonalizadoController(
            ClienteRepository clientes,
            ProductoRepository productos,
            PedidoService pedidos) {
        this.clientes = clientes;
        this.productos = productos;
        this.pedidos = pedidos;
    }

    @PostMapping
    public ResponseEntity<?> crear(
            @RequestParam Map<String, String> params,
            @RequestParam(name = "imagen_diseno", required = false) MultipartFile imagenDiseno,
            @RequestParam(name = "imagen_referencia", required = false) MultipartFile imagenReferencia,
            HttpServletRequest request) {
        try {
            var user = AuthSessionSupport.current(request);
            if (user == null) {
                return error(HttpStatus.UNAUTHORIZED, "Inicia sesión para realizar un pedido personalizado.");
            }
            if (!"CLIENTE".equals(user.rol())) {
                return error(HttpStatus.FORBIDDEN, "Solo una cuenta CLIENTE puede realizar pedidos.");
            }

            Cliente client = clientes.findFirstByCorreoIgnoreCase(user.correo())
                    .orElseGet(() -> clientes.save(
                            new Cliente(user.nombre(), "", user.correo(), "")));

            Producto product = productos.findAll().stream()
                    .filter(Producto::isActivo)
                    .findFirst()
                    .orElse(null);
            if (product == null) {
                return error(HttpStatus.BAD_REQUEST, "No hay productos activos disponibles en el catálogo.");
            }

            BigDecimal cantidad = BigDecimal.ONE;
            String rawCantidad = params.get("cantidad");
            if (rawCantidad != null && !rawCantidad.isBlank()) {
                try {
                    BigDecimal parsed = new BigDecimal(rawCantidad.trim());
                    cantidad = parsed.compareTo(new BigDecimal("0.01")) >= 0 ? parsed : BigDecimal.ONE;
                } catch (NumberFormatException ignored) {
                    cantidad = BigDecimal.ONE;
                }
            }

            LocalDate fechaEntrega = LocalDate.now().plusDays(7);
            String rawFecha = params.get("fechaEntrega");
            if (rawFecha == null || rawFecha.isBlank()) {
                rawFecha = params.get("fecha_entrega");
            }
            if (rawFecha != null && !rawFecha.isBlank()) {
                try {
                    fechaEntrega = LocalDate.parse(rawFecha.trim());
                } catch (Exception ignored) {
                    fechaEntrega = LocalDate.now().plusDays(7);
                }
            }

            StringBuilder specs = new StringBuilder("Pedido personalizado.");
            params.forEach((k, v) -> {
                if (v != null && !v.isBlank()
                        && !"cantidad".equals(k)
                        && !"fechaEntrega".equals(k)
                        && !"fecha_entrega".equals(k)) {
                    specs.append(" | ").append(k).append(": ").append(v.trim());
                }
            });

            String imagenUrl = "";
            MultipartFile archivo = (imagenDiseno != null && !imagenDiseno.isEmpty())
                    ? imagenDiseno
                    : imagenReferencia;
            if (archivo != null && !archivo.isEmpty()) {
                String type = archivo.getContentType() != null ? archivo.getContentType() : "image/jpeg";
                imagenUrl = "data:" + type + ";base64,"
                        + Base64.getEncoder().encodeToString(archivo.getBytes());
            }

            var saved = pedidos.crear(new PedidoRequest(
                    client.getId(),
                    product.getId(),
                    TipoPedido.PERSONALIZADO,
                    fechaEntrega,
                    cantidad,
                    product.getPrecioBase(),
                    specs.toString(),
                    imagenUrl));

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "message", "Tu pedido personalizado fue enviado correctamente.",
                    "pedido", Map.of("id", saved.getId())));
        } catch (IOException e) {
            return error(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudieron procesar las imágenes adjuntas.");
        } catch (Exception e) {
            e.printStackTrace();
            return error(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error al registrar pedido personalizado: " + e.getMessage());
        }
    }

    private static ResponseEntity error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}