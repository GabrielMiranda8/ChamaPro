import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonIcon,
  ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { searchOutline, handLeftOutline, star, locationOutline, navigateOutline } from 'ionicons/icons';

import { UsuarioService } from 'src/app/services/usuario.service';
import { ProfissionalBuscaService, ResultadoBusca } from 'src/app/services/profissional-busca.service';

import { CaracteristicaModel } from 'src/app/model/caracteristica.model';
import { ProfissionalPopupComponent } from 'src/app/components/profissional-popup/profissional-popup.component';
import { EnderecoService } from 'src/app/services/endereco.service';
import { EnderecoModel } from 'src/app/model/endereco.model';
import { LocalizacaoService, PosicaoModel } from 'src/app/services/localizacao.service';
import { ehAudicao, normalizar, rotuloCaracteristica, termosDaCaracteristica } from 'src/app/utils/acessibilidade.util';

@Component({
  selector: 'app-busca',
  templateUrl: './busca.page.html',
  styleUrls: ['./busca.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonIcon,
    CommonModule,
    FormsModule,
  ],
})
export class BuscaPage implements OnInit {
  textoBusca = '';

  // 'todos', 'avaliacao' ou o id de uma característica (ex: Libras)
  filtroSelecionado = 'todos';

  carregando = true;
  resultados: ResultadoBusca[] = [];
  resultadosFiltrados: ResultadoBusca[] = [];
  caracteristicas: CaracteristicaModel[] = [];
  enderecos: EnderecoModel[] = [];
  posicaoReferencia: PosicaoModel | null = null;
  origemPosicao = ''; // 'gps', 'endereco' ou '' (sem referência)
  buscandoGps = false;

  // Filtro que chegou pela URL (ex: botão "Libras" da tela inicial) antes das
  // características terem terminado de carregar
  private filtroPendente: string | null = null;

  constructor(
    private usuarioService: UsuarioService,
    private buscaService: ProfissionalBuscaService,
    private modalCtrl: ModalController,
    private localizacaoService: LocalizacaoService,
    private enderecoService: EnderecoService,
    private route: ActivatedRoute,
  ) {
    addIcons({ searchOutline, handLeftOutline, star, locationOutline, navigateOutline });
  }

  ngOnInit(): void {
    // A tela inicial manda /tabs/busca?filtro=libras
    this.route.queryParams.subscribe((params) => {
      if (params['filtro']) {
        this.aplicarFiltroDaUrl(params['filtro']);
      }
    });

    this.carregarResultados();
  }

  // Loading

  carregarResultados(): void {
    this.carregando = true;

    this.buscaService.carregar().subscribe({
      next: (dados) => {
        this.resultados = dados.resultados;
        this.enderecos = dados.enderecos;
        this.caracteristicas = dados.caracteristicas;
        this.carregando = false;

        if (this.filtroPendente !== null) {
          this.aplicarFiltroDaUrl(this.filtroPendente);
        }

        // Mostra a lista (e os filtros) na hora; o GPS chega depois e só reordena.
        // Antes a lista esperava o GPS (até 10 s) para aparecer.
        this.filtrarResultados();
        this.definirPosicaoReferencia(false);
      },
      error: (err) => {
        console.log('Erro ao carregar resultados de busca:', err);
        this.resultados = [];
        this.resultadosFiltrados = [];
        this.carregando = false;
      },
    });
  }

  // Filtros

  private aplicarFiltroDaUrl(filtro: string): void {
    if (filtro === 'libras') {
      // Ainda não carregou as características: guarda e aplica quando chegarem
      if (this.caracteristicas.length === 0) {
        this.filtroPendente = filtro;
        return;
      }
      for (const c of this.caracteristicas) {
        if (ehAudicao(c.nome)) {
          this.filtroPendente = null;
          this.selecionarFiltro(c.id);
          return;
        }
      }
    }
    this.filtroPendente = null;
  }

  selecionarFiltro(filtro: string): void {
    this.filtroSelecionado = filtro;
    this.filtrarResultados();
  }

  rotulo(c: CaracteristicaModel): string {
    return rotuloCaracteristica(c.nome);
  }

  filtrarResultados(): void {
    let lista = [...this.resultados];
    const termo = normalizar(this.textoBusca);

    // Busca por texto: nome do profissional, serviço ou característica
    // (ex: "libras", "visão", "pintura", "Carlos")
    if (termo) {
      lista = lista.filter((item) => this.combinaComTermo(item, termo));
    }

    // Filtro de chip
    if (this.filtroSelecionado !== 'todos' && this.filtroSelecionado !== 'avaliacao') {
      const idCaracteristica = this.filtroSelecionado;
      lista = lista.filter((item) => this.trabalhaCom(item, idCaracteristica));
    }

    if (this.filtroSelecionado === 'avaliacao') {
      lista = [...lista].sort((a, b) => b.profissional.nota - a.profissional.nota);
    } else {
      this.ordenarPorDistancia(lista);
    }

    this.resultadosFiltrados = lista;
  }

  private trabalhaCom(item: ResultadoBusca, idCaracteristica: string): boolean {
    for (const c of item.caracteristicasLida) {
      if (c.id === idCaracteristica) {
        return true;
      }
    }
    return false;
  }

  private combinaComTermo(item: ResultadoBusca, termo: string): boolean {
    if (normalizar(item.profissional.nome).includes(termo)) return true;
    if (normalizar(item.servico.nome).includes(termo)) return true;
    if (normalizar(item.servico.descricao).includes(termo)) return true;

    for (const c of item.caracteristicasLida) {
      for (const palavra of termosDaCaracteristica(c.nome)) {
        if (palavra.includes(termo) || termo.includes(palavra)) {
          return true;
        }
      }
    }
    return false;
  }

  // Popup do profissional (1 passo)

  async abrirPopupProfissional(item: ResultadoBusca): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: ProfissionalPopupComponent,
      componentProps: {
        profissional: item.profissional,
        profissionalServico: item.ps,
        servico: item.servico,
        cliente: this.usuarioService.getUsuarioLogado(),
      },
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      handle: false,
    });

    await modal.present();

    const { data } = await modal.onWillDismiss();

    if (data?.sucesso) {
      console.log('Pedido criado:', data.pedido);
    }

    if (data?.abrirChat) {
      console.log('Abrir chat com:', item.profissional);
    }

    if (data?.verPerfil) {
      console.log('Ver perfil:', data.idProfissional);
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  // Esse profissional trabalha com Libras (característica de audição)?
  atendeLibras(item: ResultadoBusca): boolean {
    for (const c of item.caracteristicasLida) {
      if (ehAudicao(c.nome)) {
        return true;
      }
    }
    return false;
  }

  obterIniciais(nome: string): string {
    return nome
      .split(' ')
      .slice(0, 2)
      .map((x) => x[0])
      .join('')
      .toUpperCase();
  }

  calcularAnos(data: Date): number {
    const inicio = new Date(data);
    const hoje = new Date();
    return hoje.getFullYear() - inicio.getFullYear();
  }

  // Tenta o GPS; se não conseguir, usa o endereço cadastrado do cliente logado.
  // forcarGps = true quando o usuário clicou no botão "Usar minha localização".
  async definirPosicaoReferencia(forcarGps: boolean): Promise<void> {
    this.buscandoGps = true;

    const posicaoGps = await this.localizacaoService.obterPosicaoAtual();

    if (posicaoGps !== null) {
      this.posicaoReferencia = posicaoGps;
      this.origemPosicao = 'gps';
    } else {
      if (forcarGps) {
        // Só avisa se o usuário pediu o GPS explicitamente e falhou.
        console.log('GPS indisponível, mantendo endereço cadastrado.');
      }
      this.usarEnderecoCadastradoComoReferencia();
    }

    this.buscandoGps = false;
    this.calcularDistancias();
    this.filtrarResultados();
  }

  private usarEnderecoCadastradoComoReferencia(): void {
    const usuarioLogado = this.usuarioService.getUsuarioLogado();

    for (const e of this.enderecos) {
      if (e.idUsuario === usuarioLogado.id && e.latitude !== null && e.longitude !== null) {
        this.posicaoReferencia = { latitude: e.latitude, longitude: e.longitude };
        this.origemPosicao = 'endereco';
        return;
      }
    }

    this.posicaoReferencia = null;
    this.origemPosicao = '';
  }

  private obterEnderecoDoUsuario(idUsuario: string): EnderecoModel | null {
    for (const e of this.enderecos) {
      if (e.idUsuario === idUsuario) {
        return e;
      }
    }
    return null;
  }

  private calcularDistancias(): void {
    for (const item of this.resultados) {
      if (this.posicaoReferencia === null) {
        item.distanciaKm = null;
        continue;
      }

      const endereco = this.obterEnderecoDoUsuario(item.profissional.id);

      if (endereco === null || endereco.latitude === null || endereco.longitude === null) {
        item.distanciaKm = null;
      } else {
        item.distanciaKm = this.localizacaoService.calcularDistanciaKm(
          this.posicaoReferencia.latitude,
          this.posicaoReferencia.longitude,
          endereco.latitude,
          endereco.longitude,
        );
      }
    }
  }

  // Bubble sort (mesmo padrão do pedidos.page.ts). Quem não tem distância vai pro fim.
  private ordenarPorDistancia(lista: ResultadoBusca[]): void {
    for (let i = 0; i < lista.length; i++) {
      for (let j = 0; j < lista.length - 1 - i; j++) {
        const atual = lista[j].distanciaKm;
        const proximo = lista[j + 1].distanciaKm;
        let deveTrocar = false;

        if (atual === null && proximo !== null) {
          deveTrocar = true;
        } else if (atual !== null && proximo !== null && atual > proximo) {
          deveTrocar = true;
        }

        if (deveTrocar) {
          const temp = lista[j];
          lista[j] = lista[j + 1];
          lista[j + 1] = temp;
        }
      }
    }
  }

  formatarDistancia(km: number): string {
    if (km < 1) {
      return Math.round(km * 1000) + ' m';
    }
    return km.toFixed(1).replace('.', ',') + ' km';
  }

  async usarMinhaLocalizacao(): Promise<void> {
    await this.definirPosicaoReferencia(true);
  }
}
