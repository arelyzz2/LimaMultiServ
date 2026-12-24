package pe.unamba.limamultiserv.dto;

import java.time.LocalDateTime;

public record ChatMensajeResponse(Long id, String emisor, String mensaje, String creado_en) {
    public static ChatMensajeResponse from(
            pe.unamba.limamultiserv.model.MensajeChat mensaje) {
        return new ChatMensajeResponse(
                mensaje.getId(),
                mensaje.getEmisor(),
                mensaje.getMensaje(),
                mensaje.getCreadoEn().toString());
    }
}
