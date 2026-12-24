package pe.unamba.limamultiserv.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import pe.unamba.limamultiserv.model.MensajeChat;

public interface MensajeChatRepository extends JpaRepository<MensajeChat, Long> {
    List<MensajeChat> findByCorreoAndIdGreaterThanOrderByIdAsc(String correo, Long id);
    List<MensajeChat> findByCorreoOrderByIdAsc(String correo);
}
