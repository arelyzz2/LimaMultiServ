package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChatMensajeRequest(@NotBlank @Size(max = 2000) String mensaje) {}
