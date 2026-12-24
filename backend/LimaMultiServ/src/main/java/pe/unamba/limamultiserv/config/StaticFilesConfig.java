package pe.unamba.limamultiserv.config;

import java.nio.file.Path;
import java.nio.file.Paths;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class StaticFilesConfig implements WebMvcConfigurer {
    private final Path uploadsDirectory;

    public StaticFilesConfig(@Value("${app.uploads.location:uploads}") String uploadsLocation) {
        this.uploadsDirectory = Paths.get(uploadsLocation).toAbsolutePath().normalize();
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String location = uploadsDirectory.toUri().toString();
        if (!location.endsWith("/")) {
            location += "/";
        }
        registry.addResourceHandler("/api/uploads/**")
                .addResourceLocations(location);
    }
}
