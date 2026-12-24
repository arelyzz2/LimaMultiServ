package pe.unamba.limamultiserv.dto;

import java.math.BigDecimal;
import pe.unamba.limamultiserv.model.Producto;

public record AdminProductoResponse(
        Long id,
        String nombre,
        String categoria,
        String descripcion,
        BigDecimal precio,
        String imagen,
        String imagenUrl,
        boolean destacado,
        boolean activo) {

    public static AdminProductoResponse from(Producto producto) {
        String imageUrl = producto.getImagenUrl() == null ? "" : producto.getImagenUrl();
        return new AdminProductoResponse(
                producto.getId(),
                producto.getNombre(),
                producto.getCategoria(),
                producto.getDescripcion() == null ? "" : producto.getDescripcion(),
                producto.getPrecioBase(),
                imageUrl,
                imageUrl,
                producto.isDestacado(),
                producto.isActivo());
    }
}
