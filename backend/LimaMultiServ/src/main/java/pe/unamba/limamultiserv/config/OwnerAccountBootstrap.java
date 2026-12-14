package pe.unamba.limamultiserv.config;

import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pe.unamba.limamultiserv.model.OwnerAccount;
import pe.unamba.limamultiserv.repository.OwnerAccountRepository;

@Component
public class OwnerAccountBootstrap implements ApplicationRunner {
    private final OwnerAccountRepository accounts;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String name;

    public OwnerAccountBootstrap(
            OwnerAccountRepository accounts,
            PasswordEncoder passwordEncoder,
            @Value("${app.owner.email:}") String email,
            @Value("${app.owner.password:}") String password,
            @Value("${app.owner.name:Dueña de LimaMultiServ}") String name) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
        this.email = email.trim().toLowerCase(Locale.ROOT);
        this.password = password;
        this.name = name.trim();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (accounts.count() > 0) {
            return;
        }
        if (email.isEmpty() && password.isEmpty()) {
            return;
        }
        if (email.isEmpty() || password.isEmpty()) {
            throw new IllegalStateException("Configure OWNER_EMAIL y OWNER_PASSWORD juntos.");
        }
        OwnerAccount account = new OwnerAccount();
        account.setEmail(email);
        account.setNombre(name.isEmpty() ? "Dueña de LimaMultiServ" : name);
        account.setPasswordHash(passwordEncoder.encode(password));
        accounts.save(account);
    }
}
