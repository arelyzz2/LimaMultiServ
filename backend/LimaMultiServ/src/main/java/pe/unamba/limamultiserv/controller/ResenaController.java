package pe.unamba.limamultiserv.controller;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.unamba.limamultiserv.dto.ResenaRequest;
import pe.unamba.limamultiserv.dto.ResenaResponse;
import pe.unamba.limamultiserv.model.Resena;
import pe.unamba.limamultiserv.repository.ResenaRepository;

@RestController
@RequestMapping("/api/resenas")
public class ResenaController {
    private final ResenaRepository resenas;

    public ResenaController(ResenaRepository resenas) {
        this.resenas = resenas;
    }

    @GetMapping
    public List<ResenaResponse> listar() {
        return resenas.findTop100ByOrderByCreadoEnDescIdDesc()
                .stream()
                .map(ResenaResponse::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<ResenaResponse> crear(@Valid @RequestBody ResenaRequest request) {
        Resena saved = resenas.save(new Resena(
                request.nombre().trim(),
                request.calificacion(),
                request.comentario().trim()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ResenaResponse.from(saved));
    }
}
