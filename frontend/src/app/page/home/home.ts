import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../api/flask-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  private readonly api = inject(FlaskApi);
  categorias: [string, string][] = [];
  errorMessage = '';

  ngOnInit(): void {
    this.api.get<{ categorias: [string, string][] }>('/inicio').subscribe({
      next: (response) => {
        this.categorias = response.categorias;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage =
          error.error?.error ?? 'No se pudieron cargar las categorías. Inténtalo nuevamente.';
      },
    });
  }
}
