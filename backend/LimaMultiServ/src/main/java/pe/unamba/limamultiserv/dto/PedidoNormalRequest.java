package pe.unamba.limamultiserv.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public record PedidoNormalRequest(
        @NotNull Long productoId,
        @NotNull @DecimalMin("1") @DecimalMax("1000") BigDecimal cantidad,
        @NotNull LocalDate fechaEntrega) {}
