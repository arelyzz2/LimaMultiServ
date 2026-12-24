package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResenaRequest(
        @NotBlank @Size(max = 80) String nombre,
        @Min(1) @Max(5) int calificacion,
        @NotBlank @Size(max = 1000) String comentario) {}
