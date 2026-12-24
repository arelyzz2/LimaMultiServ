package pe.unamba.limamultiserv.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import pe.unamba.limamultiserv.dto.AdminProductoResponse;
import pe.unamba.limamultiserv.dto.ProductoRequest;
import pe.unamba.limamultiserv.model.Producto;
import pe.unamba.limamultiserv.service.AuthSessionSupport;
import pe.unamba.limamultiserv.service.ProductoImageStorage;
import pe.unamba.limamultiserv.service.ProductoService;
import pe.unamba.limamultiserv.repository.ProductoRepository;

@RestController
@RequestMapping("/api/admin/catalogo")
public class AdminCatalogController {
    private static final Logger LOGGER = LoggerFactory.getLogger(AdminCatalogController.class);
    private static final List<String> DEFAULT_CATEGORIES =
            List.of("Bandas", "Banderas", "Capas", "Banderolas");

    private final ProductoService productos;
    private final ProductoRepository productoRepository;
    private final ProductoImageStorage imageStorage;

    public AdminCatalogController(
            ProductoService productos,
            ProductoRepository productoRepository,
            ProductoImageStorage imageStorage) {
        this.productos = productos;
        this.productoRepository = productoRepository;
        this.imageStorage = imageStorage;
    }

    @GetMapping
    public ResponseEntity<?> listar(HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        if (accessError != null) {
            return accessError;
        }
        List<Producto> activeProducts = productos.listarActivos();
        return ResponseEntity.ok(Map.of(
                "productos", activeProducts.stream().map(AdminProductoResponse::from).toList(),
                "categorias", categories(activeProducts)));
    }

    @GetMapping("/nuevo")
    public ResponseEntity<?> nuevo(HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        return accessError == null
                ? ResponseEntity.ok(Map.of("categorias", categories(productos.listarActivos())))
                : accessError;
    }

    @GetMapping("/{id}/editar")
    public ResponseEntity<?> obtener(
            @PathVariable("id") Long id, HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        if (accessError != null) {
            return accessError;
        }
        return productoRepository.findById(id)
                .<ResponseEntity<?>>map(product -> ResponseEntity.ok(Map.of(
                        "producto", AdminProductoResponse.from(product),
                        "categorias", categories(productos.listarActivos()))))
                .orElseGet(() -> error(HttpStatus.NOT_FOUND, "El producto solicitado no existe."));
    }

    @PostMapping("/nuevo")
    public ResponseEntity<?> crear(
            @RequestParam("nombre") String nombre,
            @RequestParam("categoria") String categoria,
            @RequestParam("precio") String precio,
            @RequestParam(name = "descripcion", defaultValue = "") String descripcion,
            @RequestParam(name = "destacado", defaultValue = "false") boolean destacado,
            @RequestParam(name = "imagen", required = false) MultipartFile imagen,
            HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        if (accessError != null) {
            return accessError;
        }
        return guardar(null, nombre, categoria, precio, descripcion, destacado, imagen);
    }

    @PostMapping("/{id}/editar")
    public ResponseEntity<?> actualizar(
            @PathVariable("id") Long id,
            @RequestParam("nombre") String nombre,
            @RequestParam("categoria") String categoria,
            @RequestParam("precio") String precio,
            @RequestParam(name = "descripcion", defaultValue = "") String descripcion,
            @RequestParam(name = "destacado", defaultValue = "false") boolean destacado,
            @RequestParam(name = "imagen", required = false) MultipartFile imagen,
            HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        if (accessError != null) {
            return accessError;
        }
        Producto existing = productoRepository.findById(id).orElse(null);
        if (existing == null) {
            return error(HttpStatus.NOT_FOUND, "El producto solicitado no existe.");
        }
        return guardar(existing, nombre, categoria, precio, descripcion, destacado, imagen);
    }

    @PostMapping("/{id}/eliminar")
    public ResponseEntity<?> eliminar(
            @PathVariable("id") Long id, HttpServletRequest request) {
        ResponseEntity<?> accessError = requireOwner(request);
        if (accessError != null) {
            return accessError;
        }
        if (!productoRepository.existsById(id)) {
            return error(HttpStatus.NOT_FOUND, "El producto solicitado no existe.");
        }
        productos.desactivar(id);
        return ResponseEntity.ok(Map.of("message", "Producto eliminado del catálogo."));
    }

    private ResponseEntity<?> guardar(
            Producto existing,
            String name,
            String category,
            String priceText,
            String description,
            boolean featured,
            MultipartFile image) {
        String normalizedName = name.trim();
        String normalizedCategory = category.trim();
        String normalizedDescription = description.trim();
        if (normalizedName.isEmpty() || normalizedName.length() > 120) {
            return error(HttpStatus.BAD_REQUEST, "Ingresa un nombre de hasta 120 caracteres.");
        }
        if (normalizedCategory.isEmpty() || normalizedCategory.length() > 60) {
            return error(HttpStatus.BAD_REQUEST, "Selecciona una categoría válida.");
        }
        if (normalizedDescription.length() > 1000) {
            return error(HttpStatus.BAD_REQUEST, "La descripción no puede superar los 1000 caracteres.");
        }

        BigDecimal price;
        try {
            price = new BigDecimal(priceText.trim());
        } catch (NumberFormatException exception) {
            return error(HttpStatus.BAD_REQUEST, "Ingresa un precio válido.");
        }
        if (price.signum() < 0 || price.scale() > 2 || price.precision() > 10) {
            return error(HttpStatus.BAD_REQUEST, "El precio debe ser positivo y tener hasta dos decimales.");
        }

        long featuredCount = productos.listarActivos().stream()
                .filter(Producto::isDestacado)
                .filter(product -> existing == null || !product.getId().equals(existing.getId()))
                .count();
        if (featured && featuredCount >= 4) {
            return error(HttpStatus.BAD_REQUEST, "Solo puedes destacar hasta cuatro productos.");
        }

        String imageUrl = existing == null || existing.getImagenUrl() == null
                ? ""
                : existing.getImagenUrl();
        if (image != null && !image.isEmpty()) {
            try {
                imageUrl = imageStorage.store(image);
            } catch (IllegalArgumentException exception) {
                return error(HttpStatus.BAD_REQUEST, exception.getMessage());
            } catch (IOException exception) {
                LOGGER.error("No se pudo guardar la imagen del producto.", exception);
                return error(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo guardar la imagen del producto.");
            }
        }

        ProductoRequest productRequest = new ProductoRequest(
                normalizedName,
                normalizedDescription,
                normalizedCategory,
                price,
                imageUrl,
                featured);
        Producto saved = existing == null
                ? productos.crear(productRequest)
                : productos.actualizar(existing.getId(), productRequest);
        String message = existing == null
                ? "Producto registrado exitosamente."
                : "Producto actualizado exitosamente.";
        Map<String, Object> response = Map.of(
                "producto", AdminProductoResponse.from(saved),
                "message", message);
        return ResponseEntity.status(existing == null ? HttpStatus.CREATED : HttpStatus.OK)
                .body(response);
    }

    private static List<List<String>> categories(List<Producto> products) {
        Map<String, String> categoryImages = new LinkedHashMap<>();
        for (String category : DEFAULT_CATEGORIES) {
            categoryImages.put(category, "");
        }
        for (Producto product : products) {
            categoryImages.putIfAbsent(
                    product.getCategoria(),
                    product.getImagenUrl() == null ? "" : product.getImagenUrl());
        }
        List<List<String>> result = new ArrayList<>();
        categoryImages.forEach((name, image) -> result.add(List.of(name, image)));
        return result;
    }

    private static ResponseEntity<?> requireOwner(HttpServletRequest request) {
        var user = AuthSessionSupport.current(request);
        if (user == null) {
            return error(HttpStatus.UNAUTHORIZED, "Inicia sesión para continuar.");
        }
        if (!"ADMIN".equals(user.rol())) {
            return error(HttpStatus.FORBIDDEN, "No tienes permiso para administrar el catálogo.");
        }
        return null;
    }

    private static ResponseEntity<Map<String, String>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
