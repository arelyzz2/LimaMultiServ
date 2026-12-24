package pe.unamba.limamultiserv.controller;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import pe.unamba.limamultiserv.dto.ResenaRequest;
import pe.unamba.limamultiserv.model.Resena;
import pe.unamba.limamultiserv.repository.ResenaRepository;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ResenaControllerTest {
    private ResenaRepository repository;
    private ResenaController controller;

    @BeforeEach
    void setUp() {
        repository = mock(ResenaRepository.class);
        controller = new ResenaController(repository);
    }

    @Test
    void listaResenasEnElOrdenDelRepositorio() {
        Resena resena = new Resena("Ana", 5, "Excelente atención");
        when(repository.findTop100ByOrderByCreadoEnDescIdDesc()).thenReturn(List.of(resena));

        var result = controller.listar();

        assertEquals(1, result.size());
        assertEquals("Ana", result.get(0).nombre());
        assertEquals("Excelente atención", result.get(0).comentario());
        verify(repository).findTop100ByOrderByCreadoEnDescIdDesc();
    }

    @Test
    void creaResenaConTextoRecortadoYLaDevuelvePublicada() {
        when(repository.save(any(Resena.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = controller.crear(new ResenaRequest(" Ana ", 4, " Muy buen trabajo "));

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertEquals("Ana", response.getBody().nombre());
        assertEquals(4, response.getBody().calificacion());
        assertEquals("Muy buen trabajo", response.getBody().comentario());
        verify(repository).save(any(Resena.class));
    }
}
