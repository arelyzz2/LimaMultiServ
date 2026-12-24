package pe.unamba.limamultiserv.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;
import pe.unamba.limamultiserv.model.Cliente;
import pe.unamba.limamultiserv.model.EstadoPedido;
import pe.unamba.limamultiserv.model.Pedido;
import pe.unamba.limamultiserv.model.Producto;
import pe.unamba.limamultiserv.model.TipoPedido;
import pe.unamba.limamultiserv.repository.PedidoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AdminCalendarioControllerTest {
    private PedidoRepository pedidos;
    private AdminCalendarioController controller;

    @BeforeEach
    void setUp() {
        pedidos = mock(PedidoRepository.class);
        controller = new AdminCalendarioController(pedidos);
    }

    @Test
    void devuelveCalendarioDelMesConClienteProductoCantidadYEstado() {
        LocalDate deliveryDate = LocalDate.of(2026, 12, 15);
        Pedido pedido = new Pedido();
        pedido.setId(42L);
        pedido.setCliente(new Cliente("Ana Pérez", "987654321", "ana@example.com", "Abancay"));
        pedido.setProducto(new Producto(
                "Banda de honor", "Bordado ceremonial", "Bandas", new BigDecimal("120.00")));
        pedido.setTipo(TipoPedido.ESTANDAR);
        pedido.setEstado(EstadoPedido.REGISTRADO);
        pedido.setCantidad(new BigDecimal("2"));
        pedido.setFechaEntrega(deliveryDate);
        when(pedidos.findByFechaEntregaBetweenOrderByFechaEntregaAscIdAsc(
                        LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31)))
                .thenReturn(List.of(pedido));
        when(pedidos.findByFechaEntregaIsNullOrderByIdAsc()).thenReturn(List.of());

        var response = controller.obtenerCalendario("2026-12", adminRequest());
        Map<?, ?> body = assertInstanceOf(Map.class, response.getBody());
        Map<?, ?> days = assertInstanceOf(Map.class, body.get("dias"));
        List<?> orders = assertInstanceOf(List.class, days.get("15"));
        AdminCalendarioController.CalendarOrder order =
                assertInstanceOf(AdminCalendarioController.CalendarOrder.class, orders.get(0));

        assertEquals(200, response.getStatusCode().value());
        assertEquals("Diciembre 2026", body.get("titulo"));
        assertEquals("2026-11", body.get("anterior"));
        assertEquals("2027-01", body.get("siguiente"));
        assertEquals("Ana Pérez", order.cliente());
        assertEquals("Banda de honor", order.producto());
        assertEquals(new BigDecimal("2"), order.cantidad());
        assertEquals("Pendiente", order.estado());
        verify(pedidos).findByFechaEntregaIsNullOrderByIdAsc();
    }

    @Test
    void rechazaAccesoDeCuentasQueNoSonAdmin() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        AuthSessionSupport.start(
                request,
                new UsuarioSesionResponse("cliente@example.com", "Cliente", "CLIENTE", false, "", ""));

        var response = controller.obtenerCalendario("2026-12", request);

        assertEquals(403, response.getStatusCode().value());
        verifyNoInteractions(pedidos);
    }

    private static MockHttpServletRequest adminRequest() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        AuthSessionSupport.start(
                request,
                new UsuarioSesionResponse("admin@example.com", "Dueña", "ADMIN", true, "", ""));
        return request;
    }
}
