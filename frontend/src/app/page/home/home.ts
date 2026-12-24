import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  readonly catalogPreviews = [
    { name: 'Bandas de honor', image: '/assets/bandas-honor.png' },
    { name: 'Capa patronal', image: '/assets/capa-patronal-dorada.png' },
    { name: 'Capa Santa Rosa', image: '/assets/capa-santa-rosa.png' },
    { name: 'Estandarte Señor de Huanca', image: '/assets/estandarte-senor-huanca.png' },
    { name: 'Estandarte Apurímac', image: '/assets/estandarte-apurimac.png' },
    { name: 'Estandarte CEBA', image: '/assets/estandarte-ceba.png' },
  ];
}
