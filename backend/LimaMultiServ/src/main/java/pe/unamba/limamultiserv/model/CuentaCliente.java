package pe.unamba.limamultiserv.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "cuentas_clientes")
public class CuentaCliente {
    @Id
    @Email
    @Size(max = 254)
    @Column(length = 254)
    private String email;

    @NotBlank
    @Size(max = 120)
    private String nombre;

    @NotBlank
    private String passwordHash;

    @NotBlank
    @Size(max = 20)
    @Column(nullable = false, length = 20)
    private String rol = "CLIENTE";

    protected CuentaCliente() {}

    public CuentaCliente(String email, String nombre, String passwordHash) {
        this.email = email;
        this.nombre = nombre;
        this.passwordHash = passwordHash;
        this.rol = "CLIENTE";
    }

    public CuentaCliente(String email, String nombre, String passwordHash, String rol) {
        this.email = email;
        this.nombre = nombre;
        this.passwordHash = passwordHash;
        this.rol = rol;
    }

    public String getEmail() {
        return email;
    }

    public String getNombre() {
        return nombre;
    }

    public String getRol() {
        return rol;
    }

    public String getPasswordHash() {
        return passwordHash;
    }
}
