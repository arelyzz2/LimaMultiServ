package pe.unamba.limamultiserv.service;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import pe.unamba.limamultiserv.dto.OwnerLoginRequest;
import pe.unamba.limamultiserv.model.OwnerAccount;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OwnerAuthServiceTest {
    private OwnerAccountRepository accounts;
    private OwnerAuthService service;

    @BeforeEach
    void setUp() {
        accounts = mock(OwnerAccountRepository.class);
        service = new OwnerAuthService(accounts, new BCryptPasswordEncoder());
    }

    @Test
    void acceptsConfiguredOwnerCredentialsCaseInsensitively() {
        OwnerAccount account = new OwnerAccount();
        account.setEmail("owner@example.com");
        account.setNombre("Dueña");
        account.setPasswordHash(new BCryptPasswordEncoder().encode("safe-password"));
        when(accounts.findById("owner@example.com")).thenReturn(Optional.of(account));

        var result = service.authenticate(
                new OwnerLoginRequest(" OWNER@EXAMPLE.COM ", "safe-password"));

        assertEquals("owner@example.com", result.email());
        assertEquals("Dueña", result.nombre());
    }

    @Test
    void rejectsIncorrectPassword() {
        OwnerAccount account = new OwnerAccount();
        account.setPasswordHash(new BCryptPasswordEncoder().encode("safe-password"));
        when(accounts.findById("owner@example.com")).thenReturn(Optional.of(account));

        assertNull(service.authenticate(new OwnerLoginRequest("owner@example.com", "wrong")));
    }
}
