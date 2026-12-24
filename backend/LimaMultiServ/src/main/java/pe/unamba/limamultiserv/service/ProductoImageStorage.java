package pe.unamba.limamultiserv.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ProductoImageStorage {
    private static final long MAX_IMAGE_SIZE = 10L * 1024 * 1024;
    private final Path uploadsDirectory;

    public ProductoImageStorage(@Value("${app.uploads.location:uploads}") String uploadsLocation) {
        this.uploadsDirectory = Paths.get(uploadsLocation).toAbsolutePath().normalize();
    }

    public String store(MultipartFile image) throws IOException {
        if (image == null || image.isEmpty()) {
            throw new IllegalArgumentException("Selecciona una imagen para el producto.");
        }
        if (image.getSize() > MAX_IMAGE_SIZE) {
            throw new IllegalArgumentException("La imagen no puede superar los 10 MB.");
        }

        String extension = switch (image.getContentType() == null
                ? ""
                : image.getContentType().toLowerCase(Locale.ROOT)) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> throw new IllegalArgumentException("La imagen debe ser JPG, PNG o WEBP.");
        };

        Path catalogDirectory = uploadsDirectory.resolve("catalogo").normalize();
        Files.createDirectories(catalogDirectory);
        Path destination = catalogDirectory.resolve(UUID.randomUUID() + extension).normalize();
        if (!destination.startsWith(catalogDirectory)) {
            throw new IllegalArgumentException("La ruta de la imagen no es válida.");
        }

        try (InputStream input = image.getInputStream()) {
            Files.copy(input, destination);
        }
        return "/uploads/catalogo/" + destination.getFileName();
    }
}
