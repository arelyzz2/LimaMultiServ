package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record OwnerRecoveryCompleteRequest(
        @NotBlank @Size(max = 254) String identifier,
        @NotBlank @Pattern(regexp = "\\d{8}") String code,
        @NotBlank @Size(min = 6, max = 128) String nuevaPassword
) {}
