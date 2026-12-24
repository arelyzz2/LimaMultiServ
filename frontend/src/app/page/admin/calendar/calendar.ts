import { HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pedido } from '../../../api/models/domain.model';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

interface CalendarResponse {
  semanas: number[][];
  dias: Record<string, Pedido[]>;
  titulo: string;
  anterior: string;
  siguiente: string;
  hoy: number;
  sin_fecha: Pedido[];
}

@Component({
  imports: [RouterLink],
  selector: 'app-calendar',
  styleUrl: './calendar.css',
  templateUrl: './calendar.html',
})
export class Calendar implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  month = '';
  title = '';
  weeks: { day: number; orders: Pedido[] }[][] = [];
  noDate: Pedido[] = [];
  today = 0;
  loading = true;
  errorMessage = '';
  hasMonthOrders = false;

  ngOnInit(): void {
    const now = new Date();
    this.month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    this.load();
  }

  load(month = this.month): void {
    this.month = month;
    this.loading = true;
    this.errorMessage = '';
    this.api.get<CalendarResponse>('/admin/calendario', new HttpParams().set('m', month)).subscribe({
      next: (response) => {
        this.month = month;
        this.title = response.titulo;
        this.today = response.hoy;
        this.noDate = response.sin_fecha ?? [];
        const ordersByDay = response.dias ?? {};
        this.hasMonthOrders = Object.values(ordersByDay).some((orders) => orders.length > 0);
        this.weeks = (response.semanas ?? []).map((week) =>
          week.map((day) => ({
            day,
            orders: day ? ordersByDay[String(day)] ?? [] : [],
          })),
        );
        this.previousMonth = response.anterior ?? '';
        this.nextMonth = response.siguiente ?? '';
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar el calendario.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  previousMonth = '';
  nextMonth = '';

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}
