import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Footer } from './footer/footer';
import { Navbar } from './navbar/navbar';

@Component({
  imports: [Footer, Navbar, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  protected readonly title = signal('LimaMultiServ');
  protected readonly showPublicShell = signal(true);

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        const path = event.urlAfterRedirects.split('?')[0];
        const isPrivatePage = path.startsWith('/cuenta') || path.startsWith('/admin');
        const isAuthPage = ['/login', '/registro', '/recuperar'].includes(path);
        this.showPublicShell.set(!isPrivatePage && !isAuthPage);
      });
  }
}
