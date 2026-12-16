import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ToastController } from '@ionic/angular/standalone';
import { BehaviorSubject, forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { environment } from 'src/environments/environment';
import { PedidoModel } from '../model/pedido.model';
import { MensagemModel } from '../model/mensagem.model';
import { PedidoService } from './pedido.service';
import { TokenService } from './token.service';
import { canceladoSemResposta, finalizadoPorAtraso, pedidoEmAtraso } from '../utils/prazo.util';

// Intervalo do polling. O app já usa esse mesmo modelo (HTTP polling, sem
// infraestrutura de push) na feature de chat, então mantemos o padrão aqui.
const INTERVALO_MS = 25000;

// Um card da central de notificações
export interface NotificacaoItem {
  id: string;
  titulo: string;
  texto: string;
  icone: string;
  cor: 'laranja' | 'azul' | 'verde' | 'vermelho' | 'cinza' | 'roxo';
  rota: any[];
  queryParams?: any;
  dispensavel: boolean;   // false = some sozinha quando a pendência é resolvida
  ordem: number;          // menor = aparece primeiro
}

@Injectable({
  providedIn: 'root',
})
export class NotificacaoService {

  private intervalId: any = null;
  private idsConhecidos = new Set<string>();
  private primeiraCarga = true;
  private proximoIdNotificacao = 1;

  // Lista atual e contador (usados pelo perfil para mostrar a bolinha)
  private listaSubject = new BehaviorSubject<NotificacaoItem[]>([]);
  lista$ = this.listaSubject.asObservable();
  total$ = this.listaSubject.pipe(map(lista => lista.length));

  constructor(
    private http: HttpClient,
    private pedidoService: PedidoService,
    private tokenService: TokenService,
    private toastController: ToastController,
  ) { }

  // Chamado uma vez, ao entrar na área logada do app (ex: TabsPage).
  async iniciar(): Promise<void> {
    if (this.intervalId) {
      return; // já está rodando
    }

    if (Capacitor.isNativePlatform()) {
      try {
        const permissao = await LocalNotifications.checkPermissions();
        if (permissao.display !== 'granted') {
          await LocalNotifications.requestPermissions();
        }
      } catch (error) {
        console.log('Erro ao solicitar permissão de notificações: ', error);
      }
    }

    this.atualizar();
    this.intervalId = setInterval(() => this.atualizar(), INTERVALO_MS);
  }

  parar(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.idsConhecidos.clear();
    this.primeiraCarga = true;
    this.listaSubject.next([]);
  }

  // Busca de novo no backend (a página de notificações chama isso ao abrir)
  atualizar(): void {
    this.carregar().subscribe({
      next: (lista) => {
        this.listaSubject.next(lista);
        this.avisarNovas(lista);
      },
      error: (err) => console.log('Erro ao carregar notificações: ', err),
    });
  }

  // ─── Montagem das notificações ─────────────────────────────────────────────

  private carregar(): Observable<NotificacaoItem[]> {
    const token = this.tokenService.extrair();
    if (!token?.id) {
      return of([]);
    }

    return forkJoin({
      pedidos: this.pedidoService.buscarPorUsuario(token.id),
      mensagens: this.http.get<MensagemModel[]>(
        `${environment.apiUrl}/mensagens/nao-lidas`,
        { headers: this.tokenService.gerarCabecalhoAutenticacao() }
      ).pipe(catchError(() => of([] as MensagemModel[]))),
    }).pipe(
      map(({ pedidos, mensagens }) => {
        const dispensadas = this.lerDispensadas(token.id);
        const itens: NotificacaoItem[] = [];

        itens.push(...this.notificacoesDeMensagens(mensagens, pedidos));

        for (const pedido of pedidos) {
          const item = this.notificacaoDePedido(pedido, token.id);
          if (item !== null && !dispensadas.has(item.id)) {
            itens.push(item);
          }
        }

        return itens.sort((a, b) => a.ordem - b.ordem);
      }),
    );
  }

  // Uma notificação por conversa: "Você tem 3 mensagens não lidas de Fulano"
  private notificacoesDeMensagens(mensagens: any[], pedidos: PedidoModel[]): NotificacaoItem[] {
    const porPedido = new Map<string, { nome: string; total: number }>();

    for (const m of mensagens) {
      const atual = porPedido.get(m.idPedido);
      if (atual) {
        atual.total++;
      } else {
        porPedido.set(m.idPedido, { nome: m.nomeRemetente, total: 1 });
      }
    }

    const itens: NotificacaoItem[] = [];
    porPedido.forEach((info, idPedido) => {
      let nomeServico = '';
      for (const p of pedidos) {
        if (p.id === idPedido) {
          nomeServico = p.nomeServico;
          break;
        }
      }

      const texto = info.total === 1
        ? `Você tem uma mensagem não lida de ${info.nome}.`
        : `Você tem ${info.total} mensagens não lidas de ${info.nome}.`;

      itens.push({
        id: `msg:${idPedido}:${info.total}`,
        titulo: 'Nova mensagem',
        texto,
        icone: 'chatbubble-ellipses-outline',
        cor: 'azul',
        rota: ['/chat', idPedido],
        queryParams: { nome: info.nome, servico: nomeServico },
        dispensavel: false,
        ordem: 2,
      });
    });

    return itens;
  }

  private notificacaoDePedido(pedido: PedidoModel, idUsuario: string): NotificacaoItem | null {
    const souProfissional = pedido.idProfissional === idUsuario;
    const outraParte = souProfissional ? pedido.nomeCliente : pedido.nomeProfissional;
    const base = { rota: ['/tabs/pedidos'], id: `${pedido.id}:${pedido.status}` };

    if (pedido.status === 'PENDENTE') {
      if (souProfissional) {
        const urgente = pedido.urgencia === 'alta' ? ' (urgente!)' : '';
        return {
          ...base, id: `pend:${pedido.id}`,
          titulo: 'Solicitação pendente',
          texto: `Você tem uma solicitação de serviço pendente: ${pedido.nomeCliente} pediu ${pedido.nomeServico}${urgente}.`,
          icone: 'time-outline', cor: 'laranja', dispensavel: false, ordem: urgente ? 0 : 1,
        };
      }
      return {
        ...base,
        titulo: 'Aguardando resposta',
        texto: `Seu pedido de ${pedido.nomeServico} está aguardando a resposta de ${outraParte}.`,
        icone: 'hourglass-outline', cor: 'cinza', dispensavel: true, ordem: 5,
      };
    }

    if (pedido.status === 'ACEITO') {
      return {
        ...base,
        titulo: souProfissional ? 'Serviço agendado' : 'Pedido aceito',
        texto: souProfissional
          ? `Você aceitou o pedido de ${pedido.nomeServico} de ${outraParte}. Não esqueça de iniciar o serviço.`
          : `${outraParte} aceitou seu pedido de ${pedido.nomeServico}.`,
        icone: 'checkmark-circle-outline', cor: 'verde', dispensavel: true, ordem: 3,
      };
    }

    if (pedido.status === 'EM_ANDAMENTO') {
      if (pedidoEmAtraso(pedido)) {
        return {
          ...base, id: `atraso:${pedido.id}`,
          titulo: 'Passou do horário previsto',
          texto: souProfissional
            ? `${pedido.nomeServico} com ${outraParte} passou do horário previsto. Finalize o serviço quando concluir.`
            : `${pedido.nomeServico} com ${outraParte} está levando mais tempo que o previsto.`,
          icone: 'time-outline', cor: 'laranja', dispensavel: true, ordem: 1,
        };
      }
      return {
        ...base,
        titulo: 'Serviço em andamento',
        texto: `${pedido.nomeServico} com ${outraParte} está em andamento.`,
        icone: 'construct-outline', cor: 'laranja', dispensavel: true, ordem: 4,
      };
    }

    if (finalizadoPorAtraso(pedido)) {
      return {
        ...base,
        rota: ['/avaliacoes'], queryParams: { pedidoId: pedido.id },
        titulo: 'Finalizado por atraso',
        texto: `${pedido.nomeServico} com ${outraParte} foi finalizado: o serviço não começou até 15 minutos após o horário agendado. Você pode avaliar.`,
        icone: 'star-outline', cor: 'laranja', dispensavel: true, ordem: 3,
      };
    }

    if (pedido.status === 'FINALIZADO') {
      return {
        ...base,
        rota: ['/avaliacoes'], queryParams: { pedidoId: pedido.id },
        titulo: 'Serviço concluído',
        texto: `${pedido.nomeServico} com ${outraParte} foi concluído. Que tal avaliar?`,
        icone: 'star-outline', cor: 'roxo', dispensavel: true, ordem: 3,
      };
    }

    if (pedido.status === 'RECUSADO') {
      return {
        ...base,
        titulo: 'Pedido recusado',
        texto: souProfissional
          ? `Você recusou o pedido de ${pedido.nomeServico} de ${outraParte}.`
          : `${outraParte} recusou seu pedido de ${pedido.nomeServico}.`,
        icone: 'close-circle-outline', cor: 'vermelho', dispensavel: true, ordem: 6,
      };
    }

    if (canceladoSemResposta(pedido)) {
      return {
        ...base,
        titulo: 'Pedido cancelado',
        texto: souProfissional
          ? `O pedido de ${pedido.nomeServico} de ${outraParte} foi cancelado: não foi aceito até o horário previsto.`
          : `Seu pedido de ${pedido.nomeServico} foi cancelado: ${outraParte} não respondeu até o horário previsto.`,
        icone: 'ban-outline', cor: 'cinza', dispensavel: true, ordem: 6,
      };
    }

    if (pedido.status === 'CANCELADO') {
      return {
        ...base,
        titulo: 'Pedido cancelado',
        texto: `O pedido de ${pedido.nomeServico} com ${outraParte} foi cancelado.`,
        icone: 'ban-outline', cor: 'cinza', dispensavel: true, ordem: 6,
      };
    }

    return null;
  }

  // ─── Avisos (celular ou tela) ──────────────────────────────────────────────

  private avisarNovas(lista: NotificacaoItem[]): void {
    // Na primeira carga só guardamos o que já existe - não faz sentido avisar
    // sobre coisas que já estavam lá antes de abrir o app.
    if (this.primeiraCarga) {
      lista.forEach(n => this.idsConhecidos.add(n.id));
      this.primeiraCarga = false;
      return;
    }

    for (const item of lista) {
      if (!this.idsConhecidos.has(item.id)) {
        this.idsConhecidos.add(item.id);
        this.notificar(item.titulo, item.texto);
      }
    }
  }

  private async notificar(titulo: string, corpo: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      // No navegador não há notificação nativa: mostra um aviso na própria tela
      try {
        const toast = await this.toastController.create({
          header: titulo,
          message: corpo,
          duration: 4000,
          position: 'top',
          color: 'dark',
        });
        await toast.present();
      } catch (error) {
        console.log(`[Notificação] ${titulo} - ${corpo}`);
      }
      return;
    }

    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: this.proximoIdNotificacao++,
            title: titulo,
            body: corpo,
            schedule: { at: new Date(Date.now() + 500) },
          },
        ],
      });
    } catch (error) {
      console.log('Erro ao disparar notificação local: ', error);
    }
  }

  // ─── Dispensar (botão X do card) ───────────────────────────────────────────

  dispensar(id: string): void {
    const token = this.tokenService.extrair();
    const dispensadas = this.lerDispensadas(token.id);
    dispensadas.add(id);
    this.salvarDispensadas(token.id, dispensadas);
    this.listaSubject.next(this.listaSubject.value.filter(n => n.id !== id));
  }

  dispensarTodas(): void {
    const token = this.tokenService.extrair();
    const dispensadas = this.lerDispensadas(token.id);
    const restantes: NotificacaoItem[] = [];

    for (const n of this.listaSubject.value) {
      if (n.dispensavel) {
        dispensadas.add(n.id);
      } else {
        restantes.push(n);
      }
    }

    this.salvarDispensadas(token.id, dispensadas);
    this.listaSubject.next(restantes);
  }

  private chaveDispensadas(idUsuario: string): string {
    return `chamapro_notif_dispensadas_${idUsuario}`;
  }

  private lerDispensadas(idUsuario: string): Set<string> {
    try {
      const bruto = localStorage.getItem(this.chaveDispensadas(idUsuario));
      return new Set<string>(bruto ? JSON.parse(bruto) : []);
    } catch {
      return new Set<string>();
    }
  }

  private salvarDispensadas(idUsuario: string, ids: Set<string>): void {
    try {
      localStorage.setItem(this.chaveDispensadas(idUsuario), JSON.stringify([...ids]));
    } catch {
      // sem localStorage: só não lembra entre sessões
    }
  }
}
