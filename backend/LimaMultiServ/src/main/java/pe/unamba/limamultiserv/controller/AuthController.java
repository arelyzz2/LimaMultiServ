package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.dto.LoginClienteRequest;
import pe.unamba.limamultiserv.dto.RegistroClienteRequest;
import pe.unamba.limamultiserv.dto.SesionAuthResponse;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;
import pe.unamba.limamultiserv.service.AuthClienteService;
import pe.unamba.limamultiserv.service.AuthSessionSupport;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthClienteService authClienteService;

    public AuthController(AuthClienteService authClienteService) {
        this.authClienteService = authClienteService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> registrar(
            @Valid @RequestBody RegistroClienteRequest request) {
        if (!authClienteService.registrar(request)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Este correo ya tiene una cuenta."));
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("message", "Cuenta creada. Ya puedes iniciar sesión."));
    }

    @PostMapping("/login")
    public ResponseEntity<UsuarioSesionResponse> login(
            @Valid @RequestBody LoginClienteRequest request,
            HttpServletRequest servletRequest) {
        UsuarioSesionResponse user = authClienteService.autenticar(request);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        AuthSessionSupport.start(servletRequest, user);
        return ResponseEntity.ok(user);
    }

    @GetMapping("/session")
    public ResponseEntity<SesionAuthResponse> session(HttpServletRequest request) {
        return ResponseEntity.ok(new SesionAuthResponse(AuthSessionSupport.current(request)));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        AuthSessionSupport.clear(request);
        return ResponseEntity.noContent().build();
    }
}
