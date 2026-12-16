import { PedidoModel } from '../model/pedido.model';

// Regras de prazo dos pedidos. O cancelamento / finalização por atraso é
// feito pelo backend; aqui só ficam os textos e o aviso de "passou do horário".

// Fim previsto do serviço (agendado pelo profissional), ou null se não houver.
export function fimPrevisto(pedido: PedidoModel): Date | null {
  const dia = pedido.dataAgendadaFinal || pedido.dataAgendadaInicial;
  const hora = pedido.horaFimAgendada;
  if (!dia || !hora) {
    return null;
  }
  const fim = new Date(`${dia}T${hora}`);
  return isNaN(fim.getTime()) ? null : fim;
}

// Serviço já iniciado, mas o horário previsto de término passou.
export function pedidoEmAtraso(pedido: PedidoModel): boolean {
  if (pedido.status !== 'EM_ANDAMENTO') {
    return false;
  }
  const fim = fimPrevisto(pedido);
  return fim !== null && Date.now() > fim.getTime();
}

export function finalizadoPorAtraso(pedido: PedidoModel): boolean {
  return pedido.status === 'FINALIZADO' && pedido.motivoEncerramento === 'ATRASO';
}

export function canceladoSemResposta(pedido: PedidoModel): boolean {
  return pedido.status === 'CANCELADO' && pedido.motivoEncerramento === 'SEM_RESPOSTA';
}

// Texto explicativo mostrado no card quando o sistema encerrou o pedido
export function textoMotivo(pedido: PedidoModel): string {
  if (canceladoSemResposta(pedido)) {
    return 'Cancelado automaticamente: o pedido não foi aceito até o horário previsto.';
  }
  if (finalizadoPorAtraso(pedido)) {
    return 'Finalizado por atraso: o serviço não foi iniciado até 15 minutos após o horário agendado. Cliente e profissional podem se avaliar.';
  }
  return '';
}
