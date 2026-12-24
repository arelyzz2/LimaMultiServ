import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

interface ConversationSummary {
  correo: string;
  nombre: string;
  mensaje: string;
  creado_en: string;
  cantidad: number;
}

@Component({
  imports: [RouterLink],
  selector: 'app-conversations',
  styleUrl: './conversations.css',
  templateUrl: './conversations.html',
})
export class Conversations implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  conversaciones: ConversationSummary[] = [];
  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.api.get<{ conversaciones: ConversationSummary[] }>('/admin/conversaciones').subscribe({
      next: (response) => {
        this.conversaciones = response.conversaciones ?? [];
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudieron cargar las conversaciones.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }
}
