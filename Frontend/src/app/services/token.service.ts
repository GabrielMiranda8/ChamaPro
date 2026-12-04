import { Injectable } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { TokenModel } from '../model/token.model';

@Injectable({
  providedIn: 'root',
})
export class TokenService {
  private readonly AUTORIZACAO_USUARIO = 'Authorization';

  salvar(resposta: any): void {
    const token = typeof resposta === 'string' ? resposta : resposta?.token;
    if (token) {
      localStorage.setItem(this.AUTORIZACAO_USUARIO, JSON.stringify({ token }));
    }
  }

  excluir(): void {
    localStorage.removeItem(this.AUTORIZACAO_USUARIO);
  }

  // Token bruto (sem "Bearer "), usado onde a autenticação não é feita via
  // header HTTP normal - ex: connectHeaders do STOMP no chat.
  obterTokenBruto(): string {
    const salvo = JSON.parse(localStorage.getItem(this.AUTORIZACAO_USUARIO) || '{}');
    return salvo?.token || '';
  }

  gerarCabecalhoAutenticacao(): HttpHeaders {
    const salvo = JSON.parse(localStorage.getItem(this.AUTORIZACAO_USUARIO) || '{}');
    const token = salvo?.token || '';
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  extrair(): TokenModel {
    const salvo = JSON.parse(localStorage.getItem(this.AUTORIZACAO_USUARIO) || '{}');
    const tokenModel = new TokenModel();

    try {
      // JWT usa base64url (- e _ no lugar de + e /) e pode ter acentos (UTF-8)
      let tokenBase64 = salvo.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (tokenBase64.length % 4) { tokenBase64 += '='; }
      const bytes = Uint8Array.from(atob(tokenBase64), c => c.charCodeAt(0));
      const tokenvJson = new TextDecoder('utf-8').decode(bytes);
      const token = JSON.parse(tokenvJson);
      tokenModel.id = token.id;
      tokenModel.nome = token.nome;
      tokenModel.email = token.sub;
      tokenModel.tipo = token.tipo;
    } catch (error) {
      console.error('Erro ao extrair token JWT', error);
    }

    return tokenModel;
  }
}
