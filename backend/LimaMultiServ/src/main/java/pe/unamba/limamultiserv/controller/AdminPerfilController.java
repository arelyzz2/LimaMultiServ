package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import pe.unamba.limamultiserv.service.AuthSessionSupport;

@RestController
@RequestMapping("/api/admin/perfil")
public class AdminPerfilController {

    @GetMapping
    public ResponseEntity<?> obtenerPerfil(HttpServletRequest request) {
        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Inicia sesión para continuar."));
        }
        return ResponseEntity.ok(user);
    }

    @PostMapping
    public ResponseEntity<?> actualizarPerfil(
            @RequestParam(name = "nombre", required = false, defaultValue = "") String nombre,
            @RequestParam(name = "correo", required = false, defaultValue = "") String correo,
            @RequestParam(name = "telefono", required = false, defaultValue = "") String telefono,
            @RequestParam(name = "clave_actual", required = false, defaultValue = "") String claveActual,
            @RequestParam(name = "clave_nueva", required = false, defaultValue = "") String claveNueva,
            @RequestParam(name = "confirmar_clave", required = false, defaultValue = "") String confirmarClave,
            @RequestParam(name = "foto", required = false) MultipartFile foto,
            HttpServletRequest request) {

        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Inicia sesión para continuar."));
        }

        if (!claveNueva.isEmpty() && !claveNueva.equals(confirmarClave)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "La nueva contraseña y su confirmación no coinciden."));
        }

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Tus datos se actualizaron correctamente.");

        if (foto != null && !foto.isEmpty()) {
            try {
                String contentType = foto.getContentType() != null ? foto.getContentType() : "image/jpeg";
                String base64 = Base64.getEncoder().encodeToString(foto.getBytes());
                response.put("foto", "data:" + contentType + ";base64," + base64);
            } catch (IOException e) {
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(Map.of("error", "No se pudo procesar la foto de perfil."));
            }
        }

        return ResponseEntity.ok(response);
    }
}