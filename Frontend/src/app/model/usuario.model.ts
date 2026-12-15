import { CaracteristicaModel } from "./caracteristica.model";
import { EnderecoModel } from "./endereco.model";

export class UsuarioModel {
    id: string;
    nome: string;
    email: string;
    senha: string;
    cpf: string;
    dtNasc: Date;
    dtConta: Date;
    nota: number
    tipo: string;
    fotoUrl: string;
    endereco: EnderecoModel | null;
    caracteristicas: CaracteristicaModel[];

    constructor(){
        this.id = "";
        this.nome = "";
        this.email = "";
        this.senha = "";
        this.cpf = "";
        this.dtNasc = new Date();
        this.dtConta = new Date();
        this.nota = 0;
        this.tipo = "";
        this.fotoUrl = "";
        this.endereco = new EnderecoModel();
        this.caracteristicas = [];
    }
}
