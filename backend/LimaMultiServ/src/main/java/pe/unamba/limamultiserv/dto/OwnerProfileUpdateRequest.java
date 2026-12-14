package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OwnerProfileUpdateRequest(
        @NotBlank @Email @Size(max = 120) String currentEmail,
        @NotBlank String currentPassword,
        @NotBlank @Email @Size(max = 120) String email,
        @NotBlank @Size(max = 100) String nombre,
        @Size(max = 30) String telefono,
        @Size(max = 255) String foto,
        @Size(max = 128) String nuevaPassword
) {}
