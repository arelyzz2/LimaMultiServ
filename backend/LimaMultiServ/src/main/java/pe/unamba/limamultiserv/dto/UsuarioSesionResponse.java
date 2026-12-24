package pe.unamba.limamultiserv.dto;

import java.io.Serializable;

public record UsuarioSesionResponse(
        String correo,
        String nombre,
        String rol,
        boolean dueno,
        String telefono,
        String foto
) implements Serializable {}
