package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OwnerRecoveryStartRequest(@NotBlank @Size(max = 254) String identifier) {}
