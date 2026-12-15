// Funções de apoio para trabalhar com as características de acessibilidade
// (Libras / dificuldade para escutar, baixa visibilidade...) e com busca de texto.

// Tira acentos e deixa minúsculo: "Média" -> "media". Usado nas comparações de busca.
export function normalizar(texto: string | null | undefined): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Característica ligada à audição (é a que representa o atendimento em Libras)
export function ehAudicao(nome: string): boolean {
  return /escut|ouv|audi|surd|libras/.test(normalizar(nome));
}

// Característica ligada à visão
export function ehVisao(nome: string): boolean {
  return /enxerg|visib|visao|visual|cego|cegueira/.test(normalizar(nome));
}

// Texto que aparece no botão de filtro. A de audição vira "Libras".
export function rotuloCaracteristica(nome: string): string {
  if (ehAudicao(nome)) {
    return 'Libras';
  }
  return nome;
}

// Palavras que o usuário pode digitar na busca para chegar nessa característica.
export function termosDaCaracteristica(nome: string): string[] {
  const termos: string[] = [normalizar(nome)];

  if (ehAudicao(nome)) {
    termos.push('libras', 'surdo', 'surdez', 'audicao', 'ouvir', 'escutar', 'deficiencia auditiva');
  }
  if (ehVisao(nome)) {
    termos.push('visao', 'visual', 'enxergar', 'cego', 'cegueira', 'baixa visao', 'deficiencia visual');
  }

  return termos;
}
