import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FlaskApi } from '../../../api/flask-api.service';

interface CustomerRow {
  cliente: { nombre: string; correo: string; telefono?: string };
  pedidos: number;
}

@Component({
  imports: [FormsModule],
  selector: 'app-customers',
  styleUrl: './customers.css',
  templateUrl: './customers.html',
})
export class Customers implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  q = '';
  rows: CustomerRow[] = [];
  loading = true;
  errorMessage = '';

  ngOnInit(): void { this.search(); }

  search(): void {
    this.loading = true;
    this.errorMessage = '';
    this.api.get<{ clientes: CustomerRow[] }>(`/admin/clientes?q=${encodeURIComponent(this.q)}`).subscribe({
      next: (response) => { this.rows = response.clientes ?? []; this.loading = false; this.changeDetector.markForCheck(); },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudieron cargar los clientes.'; this.loading = false; this.changeDetector.markForCheck(); },
    });
  }
}
