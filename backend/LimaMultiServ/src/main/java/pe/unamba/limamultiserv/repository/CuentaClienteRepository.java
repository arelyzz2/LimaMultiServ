package pe.unamba.limamultiserv.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.unamba.limamultiserv.model.CuentaCliente;
import java.util.List;

public interface CuentaClienteRepository extends JpaRepository<CuentaCliente, String> {
    List<CuentaCliente> findByRolIgnoreCaseOrderByNombreAsc(String rol);
}
