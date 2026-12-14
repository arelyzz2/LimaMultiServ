package pe.unamba.limamultiserv.service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.unamba.limamultiserv.model.OwnerAccount;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;

@Service
public class OwnerRecoveryService {
    private static final Duration CODE_LIFETIME = Duration.ofMinutes(10);
    private static final Duration SEND_INTERVAL = Duration.ofSeconds(60);
    private static final int MAX_ATTEMPTS = 5;
    private final OwnerAccountRepository accounts;
    private final PasswordEncoder passwordEncoder;
    private final OwnerRecoveryDeliveryService delivery;
    private final SecureRandom random = new SecureRandom();

    public OwnerRecoveryService(
            OwnerAccountRepository accounts,
            PasswordEncoder passwordEncoder,
            OwnerRecoveryDeliveryService delivery) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
        this.delivery = delivery;
    }

    @Transactional
    public void start(String rawIdentifier) {
        Contact contact = contact(rawIdentifier);
        if (contact == null) {
            return;
        }
        if (!delivery.isConfigured(contact.email())) {
            throw new IllegalStateException(contact.email()
                    ? "Configura SMTP para enviar códigos por correo."
                    : "Configura Twilio para enviar códigos por SMS.");
        }

        OwnerAccount account = findAccount(contact);
        if (account == null) {
            return;
        }

        Instant now = Instant.now();
        Instant lastSent = account.getRecoveryLastSentAt();
        if (lastSent != null && now.isBefore(lastSent.plus(SEND_INTERVAL))) {
            return;
        }

        String code = String.format(Locale.ROOT, "%08d", random.nextInt(100_000_000));
        account.setRecoveryCodeHash(passwordEncoder.encode(code));
        account.setRecoveryExpiresAt(now.plus(CODE_LIFETIME));
        account.setRecoveryLastSentAt(now);
        account.setRecoveryAttempts(0);
        accounts.save(account);
        try {
            if (contact.email()) {
                delivery.sendEmail(contact.destination(), code);
            } else {
                delivery.sendSms(contact.destination(), code);
            }
        } catch (RuntimeException error) {
            clearCode(account);
            accounts.save(account);
            throw error;
        }
    }

    @Transactional
    public boolean complete(String rawIdentifier, String code, String newPassword) {
        Contact contact = contact(rawIdentifier);
        if (contact == null || newPassword == null
                || newPassword.length() < 6 || newPassword.length() > 128) {
            return false;
        }
        OwnerAccount account = findAccount(contact);
        if (account == null || account.getRecoveryCodeHash() == null) {
            return false;
        }

        Instant expires = account.getRecoveryExpiresAt();
        if (expires == null || Instant.now().isAfter(expires)
                || account.getRecoveryAttempts() >= MAX_ATTEMPTS) {
            clearCode(account);
            accounts.save(account);
            return false;
        }
        if (!passwordEncoder.matches(code, account.getRecoveryCodeHash())) {
            int attempts = account.getRecoveryAttempts() + 1;
            account.setRecoveryAttempts(attempts);
            if (attempts >= MAX_ATTEMPTS) {
                clearCode(account);
            }
            accounts.save(account);
            return false;
        }

        account.setPasswordHash(passwordEncoder.encode(newPassword));
        clearCode(account);
        account.setRecoveryLastSentAt(null);
        accounts.save(account);
        return true;
    }

    private OwnerAccount findAccount(Contact contact) {
        if (contact.email()) {
            return accounts.findById(contact.destination()).orElse(null);
        }
        return accounts.findAll().stream()
                .filter(account -> normalizePhone(account.getTelefono())
                        .equals(contact.destination()))
                .findFirst().orElse(null);
    }

    private static Contact contact(String rawIdentifier) {
        if (rawIdentifier == null || rawIdentifier.isBlank()) {
            return null;
        }
        String value = rawIdentifier.trim();
        if (value.contains("@")) {
            String email = value.toLowerCase(Locale.ROOT);
            if (!email.matches("[^@\\s]+@[^@\\s.]+(?:\\.[^@\\s.]+)+")) {
                return null;
            }
            return new Contact(email, email, true);
        }
        String phone = normalizePhone(value);
        return phone.isEmpty() ? null : new Contact(phone, phone, false);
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
            return "";
        }
        return "+" + digits;
    }

    private static void clearCode(OwnerAccount account) {
        account.setRecoveryCodeHash(null);
        account.setRecoveryExpiresAt(null);
        account.setRecoveryAttempts(0);
    }

    private record Contact(String destination, String lookup, boolean email) {}
}
