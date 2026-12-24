package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.dto.PedidoNormalRequest;
import pe.unamba.limamultiserv.dto.PedidoRequest;
import pe.unamba.limamultiserv.model.Cliente;
import pe.unamba.limamultiserv.model.Producto;
import pe.unamba.limamultiserv.model.TipoPedido;
import pe.unamba.limamultiserv.repository.ClienteRepository;
import pe.unamba.limamultiserv.repository.ProductoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.service.PedidoService;

@RestController
@RequestMapping("/api/pedido-normal")
public class PedidoNormalController {
    private final ClienteRepository clientes;
    private final ProductoRepository productos;
    private final PedidoService pedidos;

    public PedidoNormalController(
            ClienteRepository clientes,
            ProductoRepository productos,
            PedidoService pedidos) {
        this.clientes = clientes;
        this.productos = productos;
        this.pedidos = pedidos;
    }

    @PostMapping
    public ResponseEntity<?> crear(
            @Valid @RequestBody PedidoNormalRequest body,
            HttpServletRequest request) {
        try {
            var user = AuthSessionSupport.current(request);
            if (user == null) {
                return error(HttpStatus.UNAUTHORIZED, "Inicia sesión para realizar un pedido.");
            }
            if (!"CLIENTE".equals(user.rol())) {
                return error(HttpStatus.FORBIDDEN, "Solo una cuenta CLIENTE puede realizar pedidos.");
            }
            if (body.fechaEntrega() == null || body.fechaEntrega().isBefore(LocalDate.now())) {
                return error(HttpStatus.BAD_REQUEST, "La fecha de entrega no puede ser anterior a hoy.");
            }

            Producto product = productos.findById(body.productoId()).orElse(null);
            if (product == null || !product.isActivo()) {
                return error(HttpStatus.BAD_REQUEST, "Selecciona un producto disponible del catálogo.");
            }

            Cliente client = clientes.findFirstByCorreoIgnoreCase(user.correo())
                    .orElseGet(() -> clientes.save(
                            new Cliente(user.nombre(), "", user.correo(), "")));

            var saved = pedidos.crear(new PedidoRequest(
                    client.getId(),
                    product.getId(),
                    TipoPedido.ESTANDAR,
                    body.fechaEntrega(),
                    body.cantidad(),
                    product.getPrecioBase(),
                    "Pedido normal del catálogo.",
                    ""));

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "message", "Tu pedido fue registrado exitosamente.",
                    "pedido", Map.of("id", saved.getId())));
        } catch (Exception e) {
            e.printStackTrace();
            return error(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error al registrar pedido: " + e.getMessage());
        }
    }

    private static ResponseEntity error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}