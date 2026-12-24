package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.repository.ClienteRepository;
import pe.unamba.limamultiserv.repository.CuentaClienteRepository;
import pe.unamba.limamultiserv.repository.PedidoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.model.CuentaCliente;

@RestController
@RequestMapping("/api/admin/clientes")
public class AdminClientesController {
    private final CuentaClienteRepository cuentas;
    private final ClienteRepository clientes;
    private final PedidoRepository pedidos;

    public AdminClientesController(
            CuentaClienteRepository cuentas,
            ClienteRepository clientes,
            PedidoRepository pedidos) {
        this.cuentas = cuentas;
        this.clientes = clientes;
        this.pedidos = pedidos;
    }

    @GetMapping
    public ResponseEntity<?> buscar(
            @RequestParam(name = "q", defaultValue = "") String q,
            HttpServletRequest request) {
        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return error(HttpStatus.UNAUTHORIZED, "Inicia sesión para continuar.");
        }
        if (!"ADMIN".equals(user.rol())) {
            return error(HttpStatus.FORBIDDEN, "No tienes permiso para ver los clientes.");
        }

        String query = normalize(q);
        List<Map<String, Object>> rows = cuentas
                .findByRolIgnoreCaseOrderByNombreAsc("CLIENTE")
                .stream()
                .filter(account -> query.isEmpty()
                        || normalize(account.getNombre()).contains(query)
                        || normalize(account.getEmail()).contains(query))
                .map(this::toCustomerRow)
                .toList();
        return ResponseEntity.ok(Map.of("clientes", rows));
    }

    private Map<String, Object> toCustomerRow(CuentaCliente account) {
        String phone = clientes.findFirstByCorreoIgnoreCase(account.getEmail())
                .map(cliente -> cliente.getTelefono() == null ? "" : cliente.getTelefono())
                .orElse("");
        return Map.of(
                "cliente",
                Map.of(
                        "nombre", account.getNombre(),
                        "correo", account.getEmail(),
                        "telefono", phone),
                "pedidos", pedidos.countByCliente_CorreoIgnoreCase(account.getEmail()));
    }

    private static String normalize(String value) {
        return Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .trim();
    }

    private static ResponseEntity<Map<String, String>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
