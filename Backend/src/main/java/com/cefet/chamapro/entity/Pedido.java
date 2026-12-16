package com.cefet.chamapro.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Date;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "tb_pedido")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Pedido {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne
    @JoinColumn(name = "servico_id", nullable = false)
    private Servico servico;

    @ManyToOne
    @JoinColumn(name = "profissional_id", nullable = false)
    private Profissional profissional;

    @ManyToOne
    @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;

    @ManyToOne
    @JoinColumn(name = "endereco_id", nullable = false)
    private Endereco endereco;

    // @ManyToOne
    // @JoinColumn(name = "chat_id", nullable = true)
    // private Chat chat;

    @Column
    @Enumerated(EnumType.STRING)
    private Status status;

    @Column(nullable = false)
    private BigDecimal preco;

    @Column(length = 500, nullable = true)
    private String descricao;

    // "baixa", "media" ou "alta". Nullable para não quebrar pedidos antigos.
    @Column(length = 10, nullable = true)
    private String urgencia;

    // Preenchido quando o sistema encerra o pedido sozinho:
    // "SEM_RESPOSTA" (profissional não aceitou a tempo -> CANCELADO) ou
    // "ATRASO" (aceito mas não iniciado em até 15 min -> FINALIZADO).
    @Column(length = 20, nullable = true)
    private String motivoEncerramento;

    @Column(nullable = true)
    private LocalDate dataSugerida;

    @Column(nullable = true)
    private LocalTime horaSugerida;

    @OneToOne(mappedBy = "pedido")
    private Compromisso compromisso;
}
