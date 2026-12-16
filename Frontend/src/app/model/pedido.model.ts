import { EnderecoModel } from "./endereco.model";

export class PedidoModel {
    id: string;
    data: Date;
    preco: number;
    status: string;
    endereco!: EnderecoModel; 
    idProfissional: string;
    idServico: string;
    idCliente: string;
    idEndereco: string; 
    nomeServico: string;
    nomeCliente: string;
    nomeProfissional: string;
    dataSugerida: string;        
    horaSugerida: string;        
    dataAgendada: string;        
    horaInicioAgendada: string;  
    horaFimAgendada: string;
    dataAgendadaInicial: string;
    dataAgendadaFinal: string;
    motivoEncerramento: string | null;   // 'SEM_RESPOSTA' | 'ATRASO' | null
    urgencia: string;            // 'baixa' | 'media' | 'alta'
    descricao: string;

    constructor(){
        this.id = "";
        this.data = new Date();
        this.preco = 0;
        this.status = "";
        this.idProfissional = "";
        this.idServico = "";
        this.idCliente = "";
        this.idEndereco = "";
        this.nomeServico = "";
        this.nomeCliente = "";
        this.nomeProfissional = "";
        this.dataSugerida = "";       
        this.horaSugerida = "";       
        this.dataAgendada = "";        
        this.horaInicioAgendada = "";  
        this.horaFimAgendada = "";
        this.dataAgendadaInicial = "";
        this.dataAgendadaFinal = "";
        this.motivoEncerramento = null;
        this.urgencia = "baixa";
        this.descricao = "";
    }
}
