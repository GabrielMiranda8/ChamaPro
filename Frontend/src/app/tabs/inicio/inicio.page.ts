import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonIcon, ModalController } from '@ionic/angular/standalone';
import { RouterModule, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  searchOutline,
  locationOutline,
  navigateOutline,
  handLeftOutline,
  star
} from 'ionicons/icons';
import { TokenModel } from 'src/app/model/token.model';
import { UsuarioModel } from 'src/app/model/usuario.model';
import { TokenService } from 'src/app/services/token.service';
import { UsuarioService } from 'src/app/services/usuario.service';
import { EnderecoModel } from 'src/app/model/endereco.model';
import { LocalizacaoService, PosicaoModel } from 'src/app/services/localizacao.service';
import { EnderecoService } from 'src/app/services/endereco.service';
import { ProfissionalBuscaService, ResultadoBusca } from 'src/app/services/profissional-busca.service';
import { ProfissionalPopupComponent } from 'src/app/components/profissional-popup/profissional-popup.component';
import { ehAudicao } from 'src/app/utils/acessibilidade.util';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonIcon, CommonModule, FormsModule]
})
export class InicioPage implements OnInit {

  dados: UsuarioModel = new UsuarioModel();
  token!: TokenModel;
  textoBusca = '';
  filtroSelecionado = 'todos';
  carregando = true;
  resultados: ResultadoBusca[] = [];   // os 3 mais próximos (o que aparece na tela)
  private todos: ResultadoBusca[] = []; // todos os profissionais
  resultadosFiltrados: ResultadoBusca[] = [];
  enderecos: EnderecoModel[] = [];
  posicaoReferencia: PosicaoModel | null = null;
  origemPosicao = ''; // 'gps', 'endereco' ou '' (sem referência)
  buscandoGps = false;

  constructor(private router: Router, private tokenService: TokenService, private usuarioService: UsuarioService,
    private buscaService: ProfissionalBuscaService,
    private localizacaoService: LocalizacaoService,
    private modalCtrl: ModalController,
    private enderecoService: EnderecoService,) {
    addIcons({
      searchOutline,
      locationOutline,
      navigateOutline,
      handLeftOutline,
      star
    });
  }

  ngOnInit() {
    this.token = this.tokenService.extrair();
    this.usuarioService.buscarPorId(this.token.id).subscribe({
      next: (usuario) => {
        this.dados = usuario;
      },
      error: (err) => {
        console.log("Erro ao carregar dados de usuário: ", err);
      }
    })
    this.carregarResultados();
  }

  carregarResultados(): void {
    this.carregando = true;

    this.buscaService.carregar().subscribe({
      next: (dados) => {
        this.enderecos = dados.enderecos;
        this.todos = dados.resultados;
        this.resultados = this.todos.slice(0, 3);
        this.carregando = false;

        // Mostra já os profissionais; a distância (GPS) chega depois e só reordena.
        // Sem o await, a lista não fica esperando o GPS (até 10 s no navegador).
        this.definirPosicaoReferencia(false);
      },
      error: (err) => {
        console.log('Erro ao carregar resultados de busca:', err);
        this.resultados = [];
        this.carregando = false;
      },
    });
  }

  async definirPosicaoReferencia(forcarGps: boolean): Promise<void> {
    this.buscandoGps = true;

    const posicaoGps = await this.localizacaoService.obterPosicaoAtual();

    if (posicaoGps !== null) {
      this.posicaoReferencia = posicaoGps;
      this.origemPosicao = 'gps';
    } else {
      if (forcarGps) {
        console.log('GPS indisponível, mantendo endereço cadastrado.');
      }
      this.usarEnderecoCadastradoComoReferencia();
    }

    this.buscandoGps = false;
    
    // Calcula as distâncias de todo mundo
    this.calcularDistancias();
    
    // Ordena do mais próximo para o mais distante
    this.ordenarPorDistancia(this.todos);

    // Mostra só os 3 primeiros (a lista completa fica em this.todos)
    this.resultados = this.todos.slice(0, 3);
  }

  // Esse profissional trabalha com Libras (característica de audição)?
  atendeLibras(item: ResultadoBusca): boolean {
    for (const c of item.caracteristicasLida) {
      if (ehAudicao(c.nome)) {
        return true;
      }
    }
    return false;
  }

  // Abre o mesmo popup da tela de busca (perfil resumido + botão Contratar)
  async abrirProfissional(item: ResultadoBusca): Promise<void> {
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
  }

  // Vai para a busca já com o filtro de Libras ligado
  buscarProfissionaisLibras() {
    this.router.navigate(['/tabs/busca'], { queryParams: { filtro: 'libras' } });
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
    for (const item of this.todos) {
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
