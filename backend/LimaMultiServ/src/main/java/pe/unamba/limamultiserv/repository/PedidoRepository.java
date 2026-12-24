package pe.unamba.limamultiserv.repository;

import pe.unamba.limamultiserv.model.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import java.util.*;
import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {
    @EntityGraph(attributePaths = {"cliente", "producto"})
    List<Pedido> findByClienteIdOrderByFechaEntregaAsc(Long clienteId);

    @EntityGraph(attributePaths = {"cliente", "producto"})
    List<Pedido> findByFechaEntregaBetweenOrderByFechaEntregaAscIdAsc(
            java.time.LocalDate desde, java.time.LocalDate hasta);

    @EntityGraph(attributePaths = {"cliente", "producto"})
    List<Pedido> findByFechaEntregaIsNullOrderByIdAsc();

    long countByCliente_CorreoIgnoreCase(String correo);
}
