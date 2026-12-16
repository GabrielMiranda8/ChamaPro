import { Injectable } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { UsuarioModel } from '../model/usuario.model';
import { ServicoModel } from '../model/servico.model';
import { EnderecoModel } from '../model/endereco.model';
import { CaracteristicaModel } from '../model/caracteristica.model';
import { CaracteristicaUsuarioModel } from '../model/caracteristica-usuario.model';
import { ProfissionalServicoModel } from '../model/profissional-servico.model';
import { AvaliacaoModel } from '../model/avaliacao.model';

import { UsuarioService } from './usuario.service';
import { ServicoService } from './servico.service';
import { EnderecoService } from './endereco.service';
import { ProfissionalServicoService } from './profissional-servico.service';
import { CaracteristicaService } from './caracteristica.service';
import { CaracteristicaUsuarioService } from './caracteristica-usuario.service';
import { AvaliacaoService } from './avaliacao.service';

// Uma linha da lista de profissionais (um profissional + um serviço que ele oferece)
export interface ResultadoBusca {
  ps: ProfissionalServicoModel;
  profissional: UsuarioModel;
  servico: ServicoModel;
  distanciaKm: number | null;            // null = profissional sem coordenadas
  caracteristicasLida: CaracteristicaModel[]; // características com as quais ele trabalha
  totalAvaliacoes: number;               // avaliações realmente recebidas (0 = ainda sem avaliação)
}

export interface DadosBusca {
  resultados: ResultadoBusca[];
  enderecos: EnderecoModel[];
  caracteristicas: CaracteristicaModel[]; // todas as características existentes
}

// Carrega tudo que as telas "Início" e "Busca" precisam, num lugar só,
// para as duas mostrarem exatamente os mesmos profissionais.
@Injectable({
  providedIn: 'root',
})
export class ProfissionalBuscaService {

  constructor(
    private usuarioService: UsuarioService,
    private servicoService: ServicoService,
    private enderecoService: EnderecoService,
    private profissionalServicoService: ProfissionalServicoService,
    private caracteristicaService: CaracteristicaService,
    private caracteristicaUsuarioService: CaracteristicaUsuarioService,
    private avaliacaoService: AvaliacaoService,
  ) { }

  carregar(): Observable<DadosBusca> {
    return forkJoin({
      profissionalServicos: this.profissionalServicoService.listar(),
      usuarios: this.usuarioService.listar(),
      servicos: this.servicoService.listar(),
      enderecos: this.enderecoService.listar(),
      // Se as características falharem, a busca continua funcionando (só sem o filtro)
      caracteristicas: this.caracteristicaService.listar()
        .pipe(catchError(() => of([] as CaracteristicaModel[]))),
      caracteristicasUsuarios: this.caracteristicaUsuarioService.listar()
        .pipe(catchError(() => of([] as CaracteristicaUsuarioModel[]))),
      avaliacoes: this.avaliacaoService.listar()
        .pipe(catchError(() => of([] as AvaliacaoModel[]))),
    }).pipe(
      map(({ profissionalServicos, usuarios, servicos, enderecos, caracteristicas, caracteristicasUsuarios, avaliacoes }) => {
        const usuarioLogado = this.usuarioService.getUsuarioLogado();
        const resultados: ResultadoBusca[] = [];

        for (const ps of profissionalServicos) {
          let profissional: UsuarioModel | null = null;
          for (const u of usuarios) {
            if (u.id === ps.idProfissional) {
              profissional = u;
              break;
            }
          }

          let servico: ServicoModel | null = null;
          for (const s of servicos) {
            if (s.id === ps.idServico) {
              servico = s;
              break;
            }
          }

          if (profissional === null || servico === null) {
            continue;
          }

          // exclui o próprio usuário logado
          if (profissional.id === usuarioLogado.id) {
            continue;
          }

          // Características com as quais ESSE profissional trabalha (lida = true)
          const caracteristicasLida: CaracteristicaModel[] = [];
          for (const cu of caracteristicasUsuarios) {
            if (cu.idUsuario === profissional.id && cu.lida) {
              for (const c of caracteristicas) {
                if (c.id === cu.idCaracteristica) {
                  caracteristicasLida.push(c);
                  break;
                }
              }
            }
          }

          // O popup do profissional lê "profissional.caracteristicas"
          profissional.caracteristicas = caracteristicasLida;

          // Nota e quantidade vêm das avaliações de verdade (e não de um valor
          // fixo do banco): sem avaliações, a nota fica 0 e o card mostra "Novo".
          let soma = 0;
          let totalAvaliacoes = 0;
          for (const a of avaliacoes) {
            if (a.alvoId === profissional.id) {
              soma += a.nota;
              totalAvaliacoes++;
            }
          }
          profissional.nota = totalAvaliacoes > 0 ? Math.round((soma / totalAvaliacoes) * 10) / 10 : 0;

          resultados.push({ ps, profissional, servico, distanciaKm: null, caracteristicasLida, totalAvaliacoes });
        }

        return { resultados, enderecos, caracteristicas };
      }),
    );
  }
}
