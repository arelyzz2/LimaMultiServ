package pe.unamba.limamultiserv.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.unamba.limamultiserv.model.Insumo;

public interface InsumoRepository extends JpaRepository<Insumo, Long> {
}