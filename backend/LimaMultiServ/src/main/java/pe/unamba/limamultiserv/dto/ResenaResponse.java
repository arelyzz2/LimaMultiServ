package pe.unamba.limamultiserv.dto;

import pe.unamba.limamultiserv.model.Resena;

public record ResenaResponse(
        Long id, String nombre, int calificacion, String comentario, String creado_en) {
    public static ResenaResponse from(Resena resena) {
        return new ResenaResponse(
                resena.getId(),
                resena.getNombre(),
                resena.getCalificacion(),
                resena.getComentario(),
                resena.getCreadoEn().toString());
    }
}
