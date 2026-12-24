package pe.unamba.limamultiserv.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import pe.unamba.limamultiserv.model.Resena;

public interface ResenaRepository extends JpaRepository<Resena, Long> {
    List<Resena> findTop100ByOrderByCreadoEnDescIdDesc();
}
