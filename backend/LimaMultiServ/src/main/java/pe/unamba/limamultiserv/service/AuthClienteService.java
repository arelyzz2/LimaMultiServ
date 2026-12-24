package pe.unamba.limamultiserv.service;

import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.unamba.limamultiserv.dto.LoginClienteRequest;
import pe.unamba.limamultiserv.dto.RegistroClienteRequest;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;
import pe.unamba.limamultiserv.model.CuentaCliente;
import pe.unamba.limamultiserv.repository.CuentaClienteRepository;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;

@Service
public class AuthClienteService {
    private final CuentaClienteRepository cuentas;
    private final OwnerAccountRepository duenas;
    private final PasswordEncoder passwordEncoder;

    public AuthClienteService(
            CuentaClienteRepository cuentas,
            OwnerAccountRepository duenas,
            PasswordEncoder passwordEncoder) {
        this.cuentas = cuentas;
        this.duenas = duenas;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public boolean registrar(RegistroClienteRequest request) {
        String email = normalizeEmail(request.email());
        if (duenas.existsById(email)) {
            return false;
        }
        if (cuentas.existsById(email)) {
            return false;
        }
        CuentaCliente cuenta = new CuentaCliente(
                email,
                request.nombre().trim(),
                passwordEncoder.encode(request.password()));
        cuentas.save(cuenta);
        return true;
    }

    @Transactional(readOnly = true)
    public UsuarioSesionResponse autenticar(LoginClienteRequest request) {
        String email = normalizeEmail(request.email());
        if (duenas.existsById(email)) {
            return null;
        }

        CuentaCliente cuenta = cuentas.findById(email).orElse(null);
        if (cuenta == null
                || !passwordEncoder.matches(request.password(), cuenta.getPasswordHash())) {
            return null;
        }
        return new UsuarioSesionResponse(
                cuenta.getEmail(),
                cuenta.getNombre(),
                cuenta.getRol(),
                "ADMIN".equals(cuenta.getRol()),
                "",
                "");
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
