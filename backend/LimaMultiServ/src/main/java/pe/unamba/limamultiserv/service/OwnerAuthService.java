package pe.unamba.limamultiserv.service;

import java.util.Locale;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import pe.unamba.limamultiserv.dto.OwnerLoginRequest;
import pe.unamba.limamultiserv.dto.OwnerLoginResponse;
import pe.unamba.limamultiserv.dto.OwnerProfileUpdateRequest;
import pe.unamba.limamultiserv.model.OwnerAccount;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;

@Service
public class OwnerAuthService {
    private final OwnerAccountRepository accounts;
    private final PasswordEncoder passwordEncoder;

    public OwnerAuthService(OwnerAccountRepository accounts, PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
    }

    public OwnerLoginResponse authenticate(OwnerLoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        OwnerAccount account = accounts.findById(email).orElse(null);
        if (account == null || !passwordEncoder.matches(request.password(), account.getPasswordHash())) {
            return null;
        }
        return response(account);
    }

    @Transactional
    public OwnerLoginResponse updateProfile(OwnerProfileUpdateRequest request) {
        String currentEmail = request.currentEmail().trim().toLowerCase(Locale.ROOT);
        OwnerAccount account = accounts.findById(currentEmail).orElse(null);
        if (account == null
                || !passwordEncoder.matches(request.currentPassword(), account.getPasswordHash())) {
            return null;
        }

        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (!email.equals(currentEmail) && accounts.existsById(email)) {
            throw new OwnerEmailAlreadyUsedException();
        }
        String phone = normalizePhone(request.telefono());
        String password = request.nuevaPassword();
        if (password != null && !password.isEmpty() && (password.length() < 6
                || password.length() > 128)) {
            throw new IllegalArgumentException("La nueva contraseña debe tener entre 6 y 128 caracteres.");
        }
        String photo = request.foto() == null ? "" : request.foto().trim();
        if (!photo.isEmpty() && !photo.matches(
                "perfiles/[a-f0-9]{32}\\.(jpg|jpeg|png|webp)")) {
            throw new IllegalArgumentException("La ruta de la foto no es válida.");
        }

        OwnerAccount updated = account;
        if (!email.equals(currentEmail)) {
            accounts.delete(account);
            accounts.flush();
            updated = new OwnerAccount();
            updated.setEmail(email);
            updated.setPasswordHash(account.getPasswordHash());
        }
        updated.setNombre(request.nombre().trim());
        updated.setTelefono(phone);
        updated.setFoto(photo);
        if (password != null && !password.isEmpty()) {
            updated.setPasswordHash(passwordEncoder.encode(password));
        }
        return response(accounts.save(updated));
    }

    private static String normalizePhone(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String digits = value.replaceAll("\\D", "");
        if (digits.length() == 9 && digits.startsWith("9")) {
            digits = "51" + digits;
        }
        if (digits.length() < 8 || digits.length() > 15) {
            throw new IllegalArgumentException("Ingresa un teléfono válido con código de país.");
        }
        return "+" + digits;
    }

    private static OwnerLoginResponse response(OwnerAccount account) {
        return new OwnerLoginResponse(
                account.getEmail(),
                account.getNombre(),
                account.getTelefono() == null ? "" : account.getTelefono(),
                account.getFoto() == null ? "" : account.getFoto());
    }
}
