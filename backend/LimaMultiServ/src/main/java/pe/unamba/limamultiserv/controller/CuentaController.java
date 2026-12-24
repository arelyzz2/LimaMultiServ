package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.dto.ChatMensajeRequest;
import pe.unamba.limamultiserv.dto.ChatMensajeResponse;
import pe.unamba.limamultiserv.dto.PerfilClienteResponse;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;
import pe.unamba.limamultiserv.model.CuentaCliente;
import pe.unamba.limamultiserv.model.EstadoPedido;
import pe.unamba.limamultiserv.model.MensajeChat;
import pe.unamba.limamultiserv.model.Pedido;
import pe.unamba.limamultiserv.repository.CuentaClienteRepository;
import pe.unamba.limamultiserv.repository.ClienteRepository;
import pe.unamba.limamultiserv.repository.MensajeChatRepository;
import pe.unamba.limamultiserv.repository.PedidoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;

@RestController
@RequestMapping("/api/cuenta")
public class CuentaController {
    private final CuentaClienteRepository cuentas;
    private final ClienteRepository clientes;
    private final MensajeChatRepository mensajes;
    private final PedidoRepository pedidoRepository;

    public CuentaController(
            CuentaClienteRepository cuentas,
            ClienteRepository clientes,
            MensajeChatRepository mensajes,
            PedidoRepository pedidos) {
        this.cuentas = cuentas;
        this.clientes = clientes;
        this.mensajes = mensajes;
        this.pedidoRepository = pedidos;
    }

    @GetMapping("/pedidos")
    public ResponseEntity<?> pedidos(HttpServletRequest request) {
        UsuarioSesionResponse user = AuthSessionSupport.current(request);
        ResponseEntity<?> accessError = validateClient(user);
        if (accessError != null) {
            return accessError;
        }
        var cliente = clientes.findFirstByCorreo(user.correo()).orElse(null);
        if (cliente == null) {
            return ResponseEntity.ok(Map.of("pedidos", List.of(), "cotizaciones", Map.of()));
        }
        List<PedidoClienteResponse> result = pedidoRepository
                .findByClienteIdOrderByFechaEntregaAsc(cliente.getId())
                .stream()
                .map(CuentaController::toPedidoCliente)
                .toList();
        return ResponseEntity.ok(Map.of("pedidos", result, "cotizaciones", Map.of()));
    }

    @GetMapping("/perfil")
    public ResponseEntity<?> perfil(HttpServletRequest request) {
        UsuarioSesionResponse user = AuthSessionSupport.current(request);
        ResponseEntity<?> accessError = validateClient(user);
        if (accessError != null) {
            return accessError;
        }
        CuentaCliente cuenta = cuentas.findById(user.correo()).orElse(null);
        if (cuenta == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(java.util.Map.of("error", "No se encontró el perfil del cliente."));
        }
        String telefono = clientes.findFirstByCorreo(cuenta.getEmail())
                .map(cliente -> cliente.getTelefono())
                .orElse("");
        return ResponseEntity.ok(java.util.Map.of(
                "cliente",
                new PerfilClienteResponse(cuenta.getNombre(), cuenta.getEmail(), telefono)));
    }

    @GetMapping("/chat/mensajes")
    public ResponseEntity<?> cargarMensajes(
            HttpServletRequest request, @RequestParam(defaultValue = "0") long desde) {
        UsuarioSesionResponse user = AuthSessionSupport.current(request);
        ResponseEntity<?> accessError = validateClient(user);
        if (accessError != null) {
            return accessError;
        }
        if (desde < 0) {
            return ResponseEntity.badRequest()
                    .body(java.util.Map.of("error", "El identificador debe ser no negativo."));
        }
        List<ChatMensajeResponse> result = mensajes
                .findByCorreoAndIdGreaterThanOrderByIdAsc(user.correo(), desde)
                .stream()
                .map(ChatMensajeResponse::from)
                .toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping("/chat/mensajes")
    public ResponseEntity<?> enviarMensaje(
            HttpServletRequest request, @Valid @RequestBody ChatMensajeRequest body) {
        UsuarioSesionResponse user = AuthSessionSupport.current(request);
        ResponseEntity<?> accessError = validateClient(user);
        if (accessError != null) {
            return accessError;
        }
        MensajeChat saved = mensajes.save(
                new MensajeChat(user.correo(), "cliente", body.mensaje().trim()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ChatMensajeResponse.from(saved));
    }

    private static ResponseEntity<?> validateClient(UsuarioSesionResponse user) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(java.util.Map.of("error", "Inicia sesión para continuar."));
        }
        if (!"CLIENTE".equals(user.rol())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(java.util.Map.of("error", "Esta acción está disponible para clientes."));
        }
        return null;
    }

    private static PedidoClienteResponse toPedidoCliente(Pedido pedido) {
        String customerName = pedido.getCliente().getNombres();
        String productName = pedido.getProducto() == null ? "" : pedido.getProducto().getNombre();
        return new PedidoClienteResponse(
                pedido.getId(),
                customerName,
                pedido.getCliente().getCorreo() == null ? "" : pedido.getCliente().getCorreo(),
                pedido.getTipo().name(),
                productName,
                pedido.getCantidad(),
                pedido.getFechaEntrega(),
                displayStatus(pedido.getEstado()),
                pedido.getEspecificaciones() == null ? "" : pedido.getEspecificaciones(),
                List.of());
    }

    private static String displayStatus(EstadoPedido estado) {
        return switch (estado) {
            case REGISTRADO, EN_REVISION -> "Pendiente";
            case ACEPTADO, EN_CONFECCION, LISTO -> "En proceso";
            case ENTREGADO, CANCELADO -> "Terminado";
        };
    }

    private record PedidoClienteResponse(
            Long id,
            String cliente,
            String correo,
            String tipo,
            String producto,
            BigDecimal cantidad,
            java.time.LocalDate entrega,
            String estado,
            String detalle,
            List<Object> adjuntos) {}
}
