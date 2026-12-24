import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MensajeChat } from '../../../api/models/domain.model';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule],
  selector: 'app-conversation',
  styleUrl: './conversation.css',
  templateUrl: './conversation.html',
})
export class Conversation implements OnInit, OnDestroy {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  private readonly changeDetector = inject(ChangeDetectorRef);
  correo = '';
  nombre = '';
  mensajes: MensajeChat[] = [];
  mensaje = '';
  loading = true;
  sending = false;
  errorMessage = '';
  private latestId = 0;
  private pollId?: number;

  ngOnInit(): void {
    this.correo = this.route.snapshot.paramMap.get('email') ?? '';
    this.api.get<{ correo: string; nombre: string; mensajes: MensajeChat[] }>(`/admin/conversacion/${encodeURIComponent(this.correo)}`).subscribe({
      next: (response) => {
        this.correo = response.correo;
        this.nombre = response.nombre;
        this.mensajes = response.mensajes ?? [];
        this.latestId = this.mensajes.reduce((latest, item) => Math.max(latest, item.id), 0);
        this.loading = false;
        this.pollId = window.setInterval(() => this.refresh(), 4000);
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar esta conversación.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  ngOnDestroy(): void { if (this.pollId) window.clearInterval(this.pollId); }

  refresh(): void {
    this.api.getOwnerConversationMessages(this.correo, this.latestId).subscribe({
      next: (items) => {
        this.mensajes = [...this.mensajes, ...items.filter((item) => item.id > this.latestId)];
        this.latestId = this.mensajes.reduce((latest, item) => Math.max(latest, item.id), this.latestId);
        this.errorMessage = '';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudieron actualizar los mensajes.');
        this.changeDetector.markForCheck();
      },
    });
  }

  submit(): void {
    this.sending = true;
    this.errorMessage = '';
    this.api.post<MensajeChat>(`/admin/conversacion/${encodeURIComponent(this.correo)}/mensajes`, { mensaje: this.mensaje }).subscribe({
      next: (item) => {
        if (!this.mensajes.some((message) => message.id === item.id)) this.mensajes = [...this.mensajes, item];
        this.latestId = Math.max(this.latestId, item.id);
        this.mensaje = '';
        this.sending = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo enviar la respuesta.');
        this.sending = false;
        this.changeDetector.markForCheck();
      },
    });
  }
}
