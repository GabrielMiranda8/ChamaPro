import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronBackOutline, arrowBackOutline, closeOutline, notificationsOffOutline, timeOutline, hourglassOutline,
  chatbubbleEllipsesOutline, checkmarkCircleOutline, constructOutline, starOutline,
  closeCircleOutline, banOutline,
} from 'ionicons/icons';

import { NotificacaoItem, NotificacaoService } from 'src/app/services/notificacao.service';

@Component({
  selector: 'app-notificacoes',
  templateUrl: './notificacoes.page.html',
  styleUrls: ['./notificacoes.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon],
})
export class NotificacoesPage implements OnInit {

  notificacoes$ = this.notificacaoService.lista$;

  constructor(private notificacaoService: NotificacaoService, private router: Router) {
    addIcons({
      chevronBackOutline, arrowBackOutline, closeOutline, notificationsOffOutline, timeOutline, hourglassOutline,
      chatbubbleEllipsesOutline, checkmarkCircleOutline, constructOutline, starOutline,
      closeCircleOutline, banOutline,
    });
  }

  ngOnInit(): void {
    // Sempre que a página abre, busca o que há de novo
    this.notificacaoService.atualizar();
  }

  voltar(): void {
    this.router.navigate(['/tabs/perfil']);
  }

  abrir(item: NotificacaoItem): void {
    this.router.navigate(item.rota, { queryParams: item.queryParams });
  }

  dispensar(event: Event, item: NotificacaoItem): void {
    event.stopPropagation();
    this.notificacaoService.dispensar(item.id);
  }

  limparTudo(): void {
    this.notificacaoService.dispensarTodas();
  }

  trackById(index: number, item: NotificacaoItem): string {
    return item.id;
  }
}
