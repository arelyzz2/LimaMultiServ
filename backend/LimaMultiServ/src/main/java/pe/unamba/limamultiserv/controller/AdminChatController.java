package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.dto.ChatMensajeRequest;
import pe.unamba.limamultiserv.dto.ChatMensajeResponse;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;
import pe.unamba.limamultiserv.model.CuentaCliente;
import pe.unamba.limamultiserv.model.MensajeChat;
import pe.unamba.limamultiserv.repository.CuentaClienteRepository;
import pe.unamba.limamultiserv.repository.MensajeChatRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;

@RestController
@RequestMapping("/api/admin")
public class AdminChatController {
    private final MensajeChatRepository mensajes;
    private final CuentaClienteRepository cuentas;

    public AdminChatController(
            MensajeChatRepository mensajes, CuentaClienteRepository cuentas) {
        this.mensajes = mensajes;
        this.cuentas = cuentas;
    }

    @GetMapping("/conversaciones")
    public ResponseEntity<?> listarConversaciones(HttpServletRequest request) {
        ResponseEntity<?> accessError = validateAdmin(request);
        if (accessError != null) {
            return accessError;
        }
        Map<String, List<MensajeChat>> byCustomer = mensajes.findAll().stream()
                .collect(Collectors.groupingBy(MensajeChat::getCorreo));
        List<ConversationSummary> conversations = byCustomer.entrySet().stream()
                .map(entry -> {
                    List<MensajeChat> thread = entry.getValue().stream()
                            .sorted(Comparator.comparing(MensajeChat::getId))
                            .toList();
                    MensajeChat latest = thread.get(thread.size() - 1);
                    CuentaCliente customer = cuentas.findById(entry.getKey()).orElse(null);
                    return new ConversationSummary(
                            entry.getKey(),
                            customer == null ? entry.getKey() : customer.getNombre(),
                            latest.getMensaje(),
                            latest.getCreadoEn().toString(),
                            thread.size());
                })
                .sorted(Comparator.comparing(ConversationSummary::creado_en).reversed())
                .toList();
        return ResponseEntity.ok(Map.of("conversaciones", conversations));
    }

    @GetMapping("/conversacion/{correo:.+}")
    public ResponseEntity<?> obtenerConversacion(
            HttpServletRequest request, @PathVariable String correo) {
        ResponseEntity<?> accessError = validateAdmin(request);
        if (accessError != null) {
            return accessError;
        }
        String email = correo.trim().toLowerCase();
        CuentaCliente customer = cuentas.findById(email).orElse(null);
        if (customer == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "No se encontró la cuenta de cliente."));
        }
        List<ChatMensajeResponse> thread = mensajes.findByCorreoOrderByIdAsc(email).stream()
                .map(ChatMensajeResponse::from)
                .toList();
        return ResponseEntity.ok(Map.of(
                "correo", email,
                "nombre", customer.getNombre(),
                "mensajes", thread));
    }

    @GetMapping("/conversacion/{correo:.+}/mensajes")
    public ResponseEntity<?> cargarMensajes(
            HttpServletRequest request,
            @PathVariable String correo,
            @RequestParam(defaultValue = "0") long desde) {
        ResponseEntity<?> accessError = validateAdmin(request);
        if (accessError != null) {
            return accessError;
        }
        if (desde < 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "El identificador debe ser no negativo."));
        }
        String email = correo.trim().toLowerCase();
        List<ChatMensajeResponse> thread = mensajes
                .findByCorreoAndIdGreaterThanOrderByIdAsc(email, desde).stream()
                .map(ChatMensajeResponse::from)
                .toList();
        return ResponseEntity.ok(thread);
    }

    @PostMapping("/conversacion/{correo:.+}/mensajes")
    public ResponseEntity<?> responder(
            HttpServletRequest request,
            @PathVariable String correo,
            @Valid @RequestBody ChatMensajeRequest body) {
        ResponseEntity<?> accessError = validateAdmin(request);
        if (accessError != null) {
            return accessError;
        }
        String email = correo.trim().toLowerCase();
        if (!cuentas.existsById(email)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "No se encontró la cuenta de cliente."));
        }
        MensajeChat saved = mensajes.save(
                new MensajeChat(email, "duena", body.mensaje().trim()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ChatMensajeResponse.from(saved));
    }

    private static ResponseEntity<?> validateAdmin(HttpServletRequest request) {
        UsuarioSesionResponse user = AuthSessionSupport.current(request);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Inicia sesión para continuar."));
        }
        if (!"ADMIN".equals(user.rol())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Solo una cuenta administradora puede acceder."));
        }
        return null;
    }

    private record ConversationSummary(
            String correo, String nombre, String mensaje, String creado_en, int cantidad) {}
}
