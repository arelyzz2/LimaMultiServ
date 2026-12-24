package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import pe.unamba.limamultiserv.model.EstadoPedido;
import pe.unamba.limamultiserv.model.Pedido;
import pe.unamba.limamultiserv.repository.ClienteRepository;
import pe.unamba.limamultiserv.repository.PedidoRepository;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.service.PedidoService;

@RestController
@RequestMapping("/api/admin")
public class AdminDashboardController {

    private final List inventarioLista = new ArrayList<>();
    private final AtomicInteger idGenerator = new AtomicInteger(1);

    private final PedidoRepository pedidoRepo;
    private final ClienteRepository clienteRepo;
    private final PedidoService pedidoService;

    public AdminDashboardController(
            PedidoRepository pedidoRepo,
            ClienteRepository clienteRepo,
            PedidoService pedidoService) {
        this.pedidoRepo = pedidoRepo;
        this.clienteRepo = clienteRepo;
        this.pedidoService = pedidoService;
    }

    @GetMapping
    public ResponseEntity<?> resumen(HttpServletRequest request) {
        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Inicia sesión para continuar."));
        }
        long totalPedidos = pedidoRepo.count();
        long totalClientes = clienteRepo.count();
        return ResponseEntity.ok(Map.of(
                "pedidos", totalPedidos,
                "clientes", totalClientes,
                "ingresos", 0,
                "pendientes", totalPedidos
        ));
    }

    @GetMapping("/pedidos")
    public ResponseEntity<?> pedidos(
            @RequestParam(name = "estado", required = false, defaultValue = "") String estado,
            HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Pedido> lista = pedidoRepo.findAll();
        return ResponseEntity.ok(Map.of("pedidos", lista));
    }

    @GetMapping("/pedido/{id}")
    public ResponseEntity<?> obtenerPedido(
            @PathVariable Long id,
            HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            Pedido pedido = pedidoService.obtener(id);
            return ResponseEntity.ok(pedido);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Pedido no encontrado."));
        }
    }

    @GetMapping("/pagos")
    public ResponseEntity<?> pagos(HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(Map.of("pagos", List.of()));
    }

    @GetMapping("/inventario")
    public ResponseEntity<?> inventario(HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(Map.of(
                "items", inventarioLista,
                "productos", inventarioLista
        ));
    }

    @PostMapping(value = "/inventario", consumes = {"multipart/form-data"})
    public ResponseEntity<?> agregarInventarioMultipart(
            @RequestParam(name = "nombre", required = false, defaultValue = "") String nombre,
            @RequestParam(name = "unidad", required = false, defaultValue = "") String unidad,
            @RequestParam(name = "stock_inicial", required = false, defaultValue = "0") String stockInicial,
            @RequestParam(name = "stock_minimo", required = false, defaultValue = "0") String stockMinimo,
            @RequestParam(name = "foto", required = false) MultipartFile foto,
            HttpServletRequest request) {

        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        Map<String, Object> item = new HashMap<>();
        item.put("id", idGenerator.getAndIncrement());
        item.put("nombre", nombre);
        item.put("unidad", unidad);
        item.put("stock", stockInicial);
        item.put("stock_inicial", stockInicial);
        item.put("stock_minimo", stockMinimo);

        if (foto != null && !foto.isEmpty()) {
            try {
                String contentType = foto.getContentType() != null ? foto.getContentType() : "image/jpeg";
                String base64 = Base64.getEncoder().encodeToString(foto.getBytes());
                item.put("foto", "data:" + contentType + ";base64," + base64);
            } catch (IOException e) {
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(Map.of("error", "No se pudo procesar la foto del insumo."));
            }
        }

        inventarioLista.add(item);

        return ResponseEntity.ok(Map.of(
                "message", "Insumo agregado correctamente.",
                "item", item,
                "items", inventarioLista
        ));
    }

    @PostMapping(value = "/inventario", consumes = {"application/json"})
    public ResponseEntity<?> agregarInventarioJson(
            @RequestBody Map<String, Object> body,
            HttpServletRequest request) {

        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        Map<String, Object> item = new HashMap<>(body);
        item.put("id", idGenerator.getAndIncrement());
        if (!item.containsKey("stock") && item.containsKey("stock_inicial")) {
            item.put("stock", item.get("stock_inicial"));
        }

        inventarioLista.add(item);

        return ResponseEntity.ok(Map.of(
                "message", "Insumo agregado correctamente.",
                "item", item,
                "items", inventarioLista
        ));
    }

    @GetMapping("/reportes")
    public ResponseEntity<?> reportes(
            @RequestParam(name = "buscar", required = false, defaultValue = "") String buscar,
            @RequestParam(name = "estado", required = false, defaultValue = "") String estado,
            @RequestParam(name = "desde", required = false, defaultValue = "") String desde,
            @RequestParam(name = "hasta", required = false, defaultValue = "") String hasta,
            HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<Pedido> todos = pedidoRepo.findAll();
        List filas = new ArrayList<>();

        String q = buscar.trim().toLowerCase();
        BigDecimal totalAprobado = BigDecimal.ZERO;
        BigDecimal totalPendiente = BigDecimal.ZERO;

        for (Pedido p : todos) {
            String nombreCliente = p.getCliente() != null && p.getCliente().getNombres() != null
                    ? p.getCliente().getNombres() : "Sin cliente";
            String correoCliente = p.getCliente() != null && p.getCliente().getCorreo() != null
                    ? p.getCliente().getCorreo() : "";
            String telefonoCliente = p.getCliente() != null && p.getCliente().getTelefono() != null
                    ? p.getCliente().getTelefono() : "";
            String nombreProducto = p.getProducto() != null && p.getProducto().getNombre() != null
                    ? p.getProducto().getNombre() : "Pedido personalizado";

            String estadoActual = p.getEstado() != null ? p.getEstado().name() : "REGISTRADO";
            String fechaStr = p.getFechaEntrega() != null ? p.getFechaEntrega().toString() : "";

            if (!q.isEmpty()
                    && !nombreCliente.toLowerCase().contains(q)
                    && !correoCliente.toLowerCase().contains(q)
                    && !nombreProducto.toLowerCase().contains(q)) {
                continue;
            }
            if (!estado.isEmpty() && !estadoActual.equalsIgnoreCase(estado)) {
                continue;
            }
            if (!desde.isEmpty() && !fechaStr.isEmpty() && fechaStr.compareTo(desde) < 0) {
                continue;
            }
            if (!hasta.isEmpty() && !fechaStr.isEmpty() && fechaStr.compareTo(hasta) > 0) {
                continue;
            }

            BigDecimal subtotal = p.getPrecioReferencial().multiply(p.getCantidad());
            boolean pagoAceptado = "ACEPTADO".equals(estadoActual)
                    || "EN_CONFECCION".equals(estadoActual)
                    || "LISTO".equals(estadoActual)
                    || "ENTREGADO".equals(estadoActual);

            if (pagoAceptado) {
                totalAprobado = totalAprobado.add(subtotal);
            } else if (!"CANCELADO".equals(estadoActual)) {
                totalPendiente = totalPendiente.add(subtotal);
            }

            Map<String, Object> fila = new HashMap<>();
            fila.put("id", p.getId());
            fila.put("clienteNombre", nombreCliente);
            fila.put("clienteCorreo", correoCliente);
            fila.put("clienteTelefono", telefonoCliente);
            fila.put("producto", nombreProducto);
            fila.put("tipo", p.getTipo() != null ? p.getTipo().name() : "ESTANDAR");
            fila.put("cantidad", p.getCantidad());
            fila.put("precioUnitario", p.getPrecioReferencial());
            fila.put("total", subtotal);
            fila.put("estado", estadoActual);
            fila.put("fechaEntrega", fechaStr);
            fila.put("especificaciones", p.getEspecificaciones() != null ? p.getEspecificaciones() : "");
            filas.add(fila);
        }

        Map<String, Object> resumen = Map.of(
                "totalPedidos", filas.size(),
                "totalAprobado", totalAprobado,
                "totalPendiente", totalPendiente
        );

        return ResponseEntity.ok(Map.of(
                "reportes", filas,
                "resumen", resumen
        ));
    }

    @PostMapping("/reportes/{id}/pago")
    public ResponseEntity<?> actualizarPagoManual(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {
        if (AuthSessionSupport.current(request) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String accion = body.getOrDefault("accion", "").toUpperCase();
        Pedido p = pedidoRepo.findById(id).orElse(null);
        if (p == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Pedido no encontrado."));
        }

        if ("ACEPTAR".equals(accion)) {
            p.setEstado(EstadoPedido.ACEPTADO);
        } else if ("RECHAZAR".equals(accion)) {
            p.setEstado(EstadoPedido.CANCELADO);
        } else {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Acción inválida. Usa ACEPTAR o RECHAZAR."));
        }

        pedidoRepo.save(p);
        return ResponseEntity.ok(Map.of(
                "message", "Pago " + ("ACEPTAR".equals(accion) ? "aceptado" : "rechazado") + " correctamente.",
                "estado", p.getEstado().name()
        ));
    }
}