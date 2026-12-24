import {
  AfterViewChecked,
  Component,
  ChangeDetectorRef,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, exhaustMap, timer } from 'rxjs';
import { MensajeChat } from '../../../api/models/domain.model';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-chat',
  styleUrl: './chat.css',
  templateUrl: './chat.html',
})
export class Chat implements OnInit, AfterViewChecked {
  private readonly api = inject(FlaskApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLElement>;
  mensajes: MensajeChat[] = [];
  mensaje = '';
  loading = true;
  sending = false;
  errorMessage = '';
  private latestId = 0;
  private pendingScroll = false;

  ngOnInit(): void {
    timer(0, 4000)
      .pipe(
        exhaustMap(() =>
          this.api.getCustomerMessages(this.latestId).pipe(
            catchError((error: unknown) => {
              this.errorMessage = apiErrorMessage(error, 'No se pudieron cargar los mensajes.');
              this.loading = false;
              this.changeDetector.markForCheck();
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((items) => {
        const newMessages = items.filter((item) => item.id > this.latestId);
        if (newMessages.length) {
          this.mensajes = [...this.mensajes, ...newMessages];
          this.latestId = newMessages.reduce(
            (latest, item) => Math.max(latest, item.id),
            this.latestId,
          );
          this.pendingScroll = true;
        }
        this.loading = false;
        this.errorMessage = '';
        this.changeDetector.markForCheck();
      });
  }

  ngAfterViewChecked(): void {
    if (this.pendingScroll && this.messagesContainer) {
      const element = this.messagesContainer.nativeElement;
      element.scrollTop = element.scrollHeight;
      this.pendingScroll = false;
    }
  }

  onEnter(event: Event): void {
    if (!(event instanceof KeyboardEvent) || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    this.submit();
  }

  formatTime(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }

  submit(): void {
    const message = this.mensaje.trim();
    if (!message || this.sending) return;
    this.sending = true;
    this.errorMessage = '';
    this.api.sendCustomerMessage(message).subscribe({
      next: (item) => {
        if (!this.mensajes.some((message) => message.id === item.id)) {
          this.mensajes = [...this.mensajes, item];
        }
        this.latestId = Math.max(this.latestId, item.id);
        this.pendingScroll = true;
        this.mensaje = '';
        this.sending = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo enviar el mensaje.');
        this.sending = false;
        this.changeDetector.markForCheck();
      },
    });
  }
}
