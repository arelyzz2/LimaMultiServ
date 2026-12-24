package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.model.EstadoPedido;
import pe.unamba.limamultiserv.model.Pedido;
import pe.unamba.limamultiserv.model.TipoPedido;
import pe.unamba.limamultiserv.repository.PedidoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;

@RestController
@RequestMapping("/api/admin/calendario")
public class AdminCalendarioController {
    private static final Locale SPANISH = Locale.forLanguageTag("es-PE");

    private final PedidoRepository pedidos;

    public AdminCalendarioController(PedidoRepository pedidos) {
        this.pedidos = pedidos;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<?> obtenerCalendario(
            @RequestParam(name = "m", required = false) String mes,
            HttpServletRequest request) {
        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return error(HttpStatus.UNAUTHORIZED, "Inicia sesión para continuar.");
        }
        if (!"ADMIN".equals(user.rol())) {
            return error(HttpStatus.FORBIDDEN, "Solo una cuenta ADMIN puede consultar el calendario.");
        }

        YearMonth yearMonth;
        try {
            yearMonth = mes == null || mes.isBlank() ? YearMonth.now() : YearMonth.parse(mes);
        } catch (DateTimeException exception) {
            return error(HttpStatus.BAD_REQUEST, "El mes debe tener el formato AAAA-MM.");
        }

        LocalDate firstDay = yearMonth.atDay(1);
        LocalDate lastDay = yearMonth.atEndOfMonth();
        Map<String, List<CalendarOrder>> ordersByDay = new LinkedHashMap<>();
        for (Pedido pedido : pedidos.findByFechaEntregaBetweenOrderByFechaEntregaAscIdAsc(firstDay, lastDay)) {
            ordersByDay
                    .computeIfAbsent(String.valueOf(pedido.getFechaEntrega().getDayOfMonth()), ignored -> new ArrayList<>())
                    .add(toCalendarOrder(pedido));
        }

        LocalDate todayDate = LocalDate.now();
        int today = todayDate.getYear() == yearMonth.getYear()
                        && todayDate.getMonthValue() == yearMonth.getMonthValue()
                ? todayDate.getDayOfMonth()
                : 0;
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("semanas", buildWeeks(yearMonth));
        response.put("dias", ordersByDay);
        response.put("titulo", monthTitle(yearMonth));
        response.put("anterior", yearMonth.minusMonths(1).toString());
        response.put("siguiente", yearMonth.plusMonths(1).toString());
        response.put("hoy", today);
        response.put(
                "sin_fecha",
                pedidos.findByFechaEntregaIsNullOrderByIdAsc().stream()
                        .map(AdminCalendarioController::toCalendarOrder)
                        .toList());
        return ResponseEntity.ok(response);
    }

    private static List<List<Integer>> buildWeeks(YearMonth yearMonth) {
        List<Integer> cells = new ArrayList<>();
        int firstWeekday = yearMonth.atDay(1).getDayOfWeek().getValue();
        for (int blank = 1; blank < firstWeekday; blank++) {
            cells.add(0);
        }
        for (int day = 1; day <= yearMonth.lengthOfMonth(); day++) {
            cells.add(day);
        }
        while (cells.size() % 7 != 0) {
            cells.add(0);
        }

        List<List<Integer>> weeks = new ArrayList<>();
        for (int offset = 0; offset < cells.size(); offset += 7) {
            weeks.add(List.copyOf(cells.subList(offset, offset + 7)));
        }
        return weeks;
    }

    private static String monthTitle(YearMonth yearMonth) {
        String month = yearMonth.getMonth().getDisplayName(TextStyle.FULL, SPANISH);
        return month.substring(0, 1).toUpperCase(SPANISH)
                + month.substring(1)
                + " "
                + yearMonth.getYear();
    }

    private static CalendarOrder toCalendarOrder(Pedido pedido) {
        String clientName = pedido.getCliente().getNombres();
        String email = pedido.getCliente().getCorreo();
        String productName = pedido.getProducto() == null ? "" : pedido.getProducto().getNombre();
        LocalDate deliveryDate = pedido.getFechaEntrega();
        return new CalendarOrder(
                pedido.getId(),
                clientName == null ? "Cliente" : clientName,
                email == null ? "" : email,
                displayType(pedido.getTipo()),
                productName,
                pedido.getCantidad() == null ? BigDecimal.ONE : pedido.getCantidad(),
                deliveryDate == null ? null : deliveryDate.toString(),
                displayStatus(pedido.getEstado()),
                pedido.getEspecificaciones() == null ? "" : pedido.getEspecificaciones(),
                List.of());
    }

    private static String displayType(TipoPedido type) {
        if (type == TipoPedido.PERSONALIZADO) {
            return "Pedido personalizado";
        }
        return "Pedido estándar";
    }

    private static String displayStatus(EstadoPedido status) {
        if (status == null) {
            return "Pendiente";
        }
        return switch (status) {
            case REGISTRADO, EN_REVISION -> "Pendiente";
            case ACEPTADO, EN_CONFECCION, LISTO -> "En proceso";
            case ENTREGADO, CANCELADO -> "Terminado";
        };
    }

    private static ResponseEntity<Map<String, String>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }

    public record CalendarOrder(
            Long id,
            String cliente,
            String correo,
            String tipo,
            String producto,
            BigDecimal cantidad,
            String entrega,
            String estado,
            String detalle,
            List<Object> adjuntos) {}
}
