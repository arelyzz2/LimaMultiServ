package pe.unamba.limamultiserv.service;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import pe.unamba.limamultiserv.dto.LoginClienteRequest;
import pe.unamba.limamultiserv.dto.RegistroClienteRequest;
import pe.unamba.limamultiserv.model.CuentaCliente;
import pe.unamba.limamultiserv.repository.CuentaClienteRepository;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AuthClienteServiceTest {
    private CuentaClienteRepository cuentas;
    private OwnerAccountRepository duenas;
    private BCryptPasswordEncoder passwordEncoder;
    private AuthClienteService service;

    @BeforeEach
    void setUp() {
        cuentas = mock(CuentaClienteRepository.class);
        duenas = mock(OwnerAccountRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        service = new AuthClienteService(cuentas, duenas, passwordEncoder);
    }

    @Test
    void registraCuentaConCorreoNormalizadoYContrasenaHasheada() {
        when(duenas.existsById("ana@example.com")).thenReturn(false);
        when(cuentas.existsById("ana@example.com")).thenReturn(false);
        when(cuentas.save(any(CuentaCliente.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertTrue(service.registrar(new RegistroClienteRequest(
                "Ana Cliente", "Ana@Example.com", "clave-segura")));

        var saved = org.mockito.ArgumentCaptor.forClass(CuentaCliente.class);
        verify(cuentas).save(saved.capture());
        assertEquals("ana@example.com", saved.getValue().getEmail());
        assertEquals("CLIENTE", saved.getValue().getRol());
        assertNotEquals("clave-segura", saved.getValue().getPasswordHash());
        assertTrue(passwordEncoder.matches("clave-segura", saved.getValue().getPasswordHash()));
    }

    @Test
    void noRegistraCorreoDeDuenaNiCuentaYaRegistrada() {
        when(duenas.existsById("duena@example.com")).thenReturn(true);

        assertFalse(service.registrar(
                new RegistroClienteRequest("Dueña", "duena@example.com", "clave-segura")));

        verify(cuentas, never()).save(any(CuentaCliente.class));
    }

    @Test
    void autenticaClientaYRechazaContrasenaIncorrecta() {
        CuentaCliente cuenta = new CuentaCliente(
                "ana@example.com", "Ana Cliente", passwordEncoder.encode("clave-segura"));
        when(duenas.existsById("ana@example.com")).thenReturn(false);
        when(cuentas.findById("ana@example.com")).thenReturn(Optional.of(cuenta));

        var authenticated = service.autenticar(
                new LoginClienteRequest("ANA@EXAMPLE.COM", "clave-segura"));
        var rejected = service.autenticar(
                new LoginClienteRequest("ana@example.com", "incorrecta"));

        assertEquals("ana@example.com", authenticated.correo());
        assertEquals("CLIENTE", authenticated.rol());
        assertFalse(authenticated.dueno());
        assertNull(rejected);
    }

    @Test
    void autenticaCuentaConRolAdminDesdeLaTablaDeCuentas() {
        CuentaCliente cuenta = new CuentaCliente(
                "admin@example.com", "Administradora", passwordEncoder.encode("clave-segura"), "ADMIN");
        when(duenas.existsById("admin@example.com")).thenReturn(false);
        when(cuentas.findById("admin@example.com")).thenReturn(Optional.of(cuenta));

        var authenticated = service.autenticar(
                new LoginClienteRequest("admin@example.com", "clave-segura"));

        assertEquals("ADMIN", authenticated.rol());
        assertTrue(authenticated.dueno());
    }
}
