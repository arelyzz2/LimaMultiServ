package pe.unamba.limamultiserv.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "cuentas_duena")
public class OwnerAccount {
    @Id
    @Column(nullable = false, length = 120)
    private String email;

    @Column(nullable = false, length = 120)
    private String nombre;

    @Column(nullable = false, length = 100)
    private String passwordHash;

    @Column(length = 30)
    private String telefono = "";

    @Column(length = 255)
    private String foto = "";

    @Column(length = 100)
    private String recoveryCodeHash;

    private Instant recoveryExpiresAt;
    private Instant recoveryLastSentAt;
    private int recoveryAttempts;

    public OwnerAccount() {}

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getTelefono() { return telefono; }
    public void setTelefono(String telefono) { this.telefono = telefono; }
    public String getFoto() { return foto; }
    public void setFoto(String foto) { this.foto = foto; }
    public String getRecoveryCodeHash() { return recoveryCodeHash; }
    public void setRecoveryCodeHash(String recoveryCodeHash) {
        this.recoveryCodeHash = recoveryCodeHash;
    }
    public Instant getRecoveryExpiresAt() { return recoveryExpiresAt; }
    public void setRecoveryExpiresAt(Instant recoveryExpiresAt) {
        this.recoveryExpiresAt = recoveryExpiresAt;
    }
    public Instant getRecoveryLastSentAt() { return recoveryLastSentAt; }
    public void setRecoveryLastSentAt(Instant recoveryLastSentAt) {
        this.recoveryLastSentAt = recoveryLastSentAt;
    }
    public int getRecoveryAttempts() { return recoveryAttempts; }
    public void setRecoveryAttempts(int recoveryAttempts) {
        this.recoveryAttempts = recoveryAttempts;
    }
}
