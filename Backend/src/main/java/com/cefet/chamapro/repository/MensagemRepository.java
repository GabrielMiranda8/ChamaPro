package com.cefet.chamapro.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.cefet.chamapro.entity.Mensagem;

public interface MensagemRepository extends JpaRepository<Mensagem, String> {

    List<Mensagem> findByPedido_IdOrderByDataAsc(String idPedido);

    // Mensagens que o usuário ainda não leu (em qualquer pedido em que ele seja
    // o cliente ou o profissional), da mais nova para a mais antiga.
    @Query("select m from Mensagem m "
            + "where m.lida = false and m.remetente.id <> :idUsuario "
            + "and (m.pedido.cliente.id = :idUsuario or m.pedido.profissional.id = :idUsuario) "
            + "order by m.data desc")
    List<Mensagem> findNaoLidasDoUsuario(@Param("idUsuario") String idUsuario);

    List<Mensagem> findByPedido_IdAndLidaFalseAndRemetente_IdNot(String idPedido, String idUsuarioLogado);
}