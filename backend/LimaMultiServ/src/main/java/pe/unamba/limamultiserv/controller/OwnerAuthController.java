package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;
import pe.unamba.limamultiserv.dto.OwnerProfileUpdateRequest;
import pe.unamba.limamultiserv.dto.OwnerLoginRequest;
import pe.unamba.limamultiserv.dto.OwnerLoginResponse;
import pe.unamba.limamultiserv.dto.OwnerRecoveryCompleteRequest;
import pe.unamba.limamultiserv.dto.OwnerRecoveryStartRequest;
import pe.unamba.limamultiserv.service.OwnerEmailAlreadyUsedException;
import pe.unamba.limamultiserv.service.OwnerAuthService;
import pe.unamba.limamultiserv.service.OwnerRecoveryService;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;

@RestController
@RequestMapping("/api/auth/owner")
public class OwnerAuthController {
    private final OwnerAuthService ownerAuthService;
    private final OwnerRecoveryService ownerRecoveryService;

    public OwnerAuthController(
            OwnerAuthService ownerAuthService,
            OwnerRecoveryService ownerRecoveryService) {
        this.ownerAuthService = ownerAuthService;
        this.ownerRecoveryService = ownerRecoveryService;
    }

    @PostMapping("/login")
    public ResponseEntity<OwnerLoginResponse> login(
            @Valid @RequestBody OwnerLoginRequest request,
            HttpServletRequest servletRequest) {
        OwnerLoginResponse owner = ownerAuthService.authenticate(request);
        if (owner == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        AuthSessionSupport.start(
                servletRequest,
                new UsuarioSesionResponse(
                        owner.email(), owner.nombre(), "ADMIN", true, owner.telefono(), owner.foto()));
        return ResponseEntity.ok(owner);
    }

    @PostMapping("/profile")
    public ResponseEntity<?> updateProfile(
            @Valid @RequestBody OwnerProfileUpdateRequest request) {
        try {
            OwnerLoginResponse owner = ownerAuthService.updateProfile(request);
            if (owner == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "La contraseña actual no es correcta."));
            }
            return ResponseEntity.ok(owner);
        } catch (OwnerEmailAlreadyUsedException error) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Ese correo ya está asociado a otra cuenta."));
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(Map.of("error", error.getMessage()));
        }
    }

    @PostMapping("/recovery/start")
    public ResponseEntity<?> startRecovery(
            @Valid @RequestBody OwnerRecoveryStartRequest request) {
        try {
            ownerRecoveryService.start(request.identifier());
            return ResponseEntity.accepted().body(Map.of(
                    "message", "Si encontramos la cuenta, enviaremos un código de recuperación."));
        } catch (IllegalStateException error) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", error.getMessage()));
        }
    }

    @PostMapping("/recovery/finish")
    public ResponseEntity<?> finishRecovery(
            @Valid @RequestBody OwnerRecoveryCompleteRequest request) {
        boolean updated = ownerRecoveryService.complete(
                request.identifier(), request.code(), request.nuevaPassword());
        if (!updated) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "El código no es válido o ha vencido."));
        }
        return ResponseEntity.ok(Map.of("message", "La contraseña se actualizó correctamente."));
    }
}
