package com.cefet.chamapro.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cefet.chamapro.dto.AceitarPedidoDTO;
import com.cefet.chamapro.dto.PedidoRequestDTO;
import com.cefet.chamapro.dto.PedidoResponseDTO;
import com.cefet.chamapro.entity.Profissional;
import com.cefet.chamapro.entity.Servico;
import com.cefet.chamapro.entity.Status;
import com.cefet.chamapro.entity.Pedido;
import com.cefet.chamapro.entity.Cliente;
import com.cefet.chamapro.entity.Compromisso;
import com.cefet.chamapro.entity.Endereco;
import com.cefet.chamapro.exception.BusinessException;
import com.cefet.chamapro.exception.ResourceNotFoundException;
import com.cefet.chamapro.repository.ProfissionalRepository;
import com.cefet.chamapro.repository.ServicoRepository;
import com.cefet.chamapro.repository.PedidoRepository;
import com.cefet.chamapro.repository.ClienteRepository;
import com.cefet.chamapro.repository.CompromissoRepository;
import com.cefet.chamapro.repository.EnderecoRepository;

@Service
public class PedidoService {

    @Autowired
    private PedidoRepository pRepository;

    @Autowired
    private ProfissionalRepository profissionalRepository;

    @Autowired
    private ClienteRepository clienteRepository;

    @Autowired
    private ServicoRepository servicoRepository;

    @Autowired
    private EnderecoRepository enderecoRepository;

    @Autowired
    private CompromissoService compromissoService;

    // O servidor roda em UTC; os horários dos pedidos são de Brasília.
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final long TOLERANCIA_MINUTOS = 15;
    public static final String MOTIVO_SEM_RESPOSTA = "SEM_RESPOSTA";
    public static final String MOTIVO_ATRASO = "ATRASO";

    @Transactional
    public List<PedidoResponseDTO> listar() {
        List<Pedido> ps = pRepository.findAll();
        aplicarExpiracoes(ps);
        return ps.stream().map(PedidoResponseDTO::new).toList();
    }

    @Transactional
    public PedidoResponseDTO buscarPorId(String id) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));
        aplicarExpiracao(p, agora());
        return new PedidoResponseDTO(p);
    }

    @Transactional
    public List<PedidoResponseDTO> listarPorProfissional(String idProfissional) {
        if (!profissionalRepository.existsById(idProfissional)) {
            throw new ResourceNotFoundException("Profissional não encontrado. Id: " + idProfissional);
        }

        List<Pedido> pedidos = pRepository.findByProfissional_Id(idProfissional);
        aplicarExpiracoes(pedidos);

        return pedidos.stream()
                .map(PedidoResponseDTO::new)
                .toList();
    }

    @Transactional
    public List<PedidoResponseDTO> listarPorCliente(String idCliente) {
        if (!clienteRepository.existsById(idCliente)) {
            throw new ResourceNotFoundException("Usuário não encontrado. Id: " + idCliente);
        }

        List<Pedido> pedidos = pRepository.findByCliente_Id(idCliente);
        aplicarExpiracoes(pedidos);

        return pedidos.stream()
                .map(PedidoResponseDTO::new)
                .toList();
    }

    @Transactional
    public List<PedidoResponseDTO> listarPorUsuario(String idUsuario) {
        if (!clienteRepository.existsById(idUsuario) && !profissionalRepository.existsById(idUsuario)) {
            throw new ResourceNotFoundException("Usuário não encontrado. Id: " + idUsuario);
        }

        List<Pedido> pedidos = pRepository.findByCliente_Id(idUsuario);
        pedidos.addAll(pRepository.findByProfissional_Id(idUsuario));
        aplicarExpiracoes(pedidos);

        return pedidos.stream()
                .map(PedidoResponseDTO::new)
                .toList();
    }

    @Transactional
    public List<PedidoResponseDTO> listarPorServico(String idServico) {
        if (!servicoRepository.existsById(idServico)) {
            throw new ResourceNotFoundException("Serviço não encontrado. Id: " + idServico);
        }

        List<Pedido> pedidos = pRepository.findByServico_Id(idServico);
        aplicarExpiracoes(pedidos);

        return pedidos.stream()
                .map(PedidoResponseDTO::new)
                .toList();
    }

    @Transactional
    public PedidoResponseDTO inserir(PedidoRequestDTO dto) {

        Profissional profissional = profissionalRepository.findById(dto.getIdProfissional())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Profissional não encontrado. Id: " + dto.getIdProfissional()));

        Cliente cliente = clienteRepository.findById(dto.getIdCliente())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado. Id: " + dto.getIdCliente()));

        Servico servico = servicoRepository.findById(dto.getIdServico())
                .orElseThrow(() -> new ResourceNotFoundException("Serviço não encontrado. Id: " + dto.getIdServico()));

        Endereco endereco = enderecoRepository.findById(dto.getIdEndereco())
                .orElseThrow(
                        () -> new ResourceNotFoundException("Endereço não encontrado. Id: " + dto.getIdEndereco()));

        Pedido p = new Pedido();
        p.setProfissional(profissional);
        p.setCliente(cliente);
        p.setServico(servico);
        p.setEndereco(endereco);
        p.setPreco(dto.getPreco());
        p.setDataSugerida(dto.getDataSugerida());
        p.setHoraSugerida(dto.getHoraSugerida());
        p.setDescricao(dto.getDescricao());
        p.setUrgencia(normalizarUrgencia(dto.getUrgencia()));
        p.setStatus(Status.PENDENTE);

        return new PedidoResponseDTO(pRepository.save(p));
    }

    @Transactional
    public PedidoResponseDTO aceitar(String id, AceitarPedidoDTO dto) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));

        aplicarExpiracao(p, agora());

        if (p.getStatus() != Status.PENDENTE) {
            throw new BusinessException("Só é possível aceitar um pedido que está pendente.");
        }

        compromissoService.inserir(p, dto.getDataInicio(), dto.getDataFim(), dto.getHoraInicio(), dto.getHoraFim());

        p.setStatus(Status.ACEITO);
        return new PedidoResponseDTO(pRepository.save(p));
    }

    @Transactional
    public PedidoResponseDTO atualizar(String id, PedidoRequestDTO dto) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));

        Endereco endereco = enderecoRepository.findById(dto.getIdEndereco())
                .orElseThrow(
                        () -> new ResourceNotFoundException("Endereço não encontrado. Id: " + dto.getIdEndereco()));

        p.setPreco(dto.getPreco());
        p.setEndereco(endereco);
        p.setDescricao(dto.getDescricao());
        if (dto.getUrgencia() != null) {
            p.setUrgencia(normalizarUrgencia(dto.getUrgencia()));
        }

        return new PedidoResponseDTO(pRepository.save(p));
    }

    // Aceita só "baixa", "media" ou "alta" (sem diferenciar maiúsculas/acentos
    // de "média"). Qualquer outra coisa vira "baixa".
    private String normalizarUrgencia(String urgencia) {
        if (urgencia == null) {
            return "baixa";
        }
        String u = urgencia.trim().toLowerCase().replace("é", "e");
        if (u.equals("media") || u.equals("alta")) {
            return u;
        }
        return "baixa";
    }

    // ─── Expiração automática ───────────────────────────────────────────────
    // Roda toda vez que os pedidos são lidos, então o resultado fica certo
    // mesmo que o servidor tenha ficado "dormindo" (plano gratuito do Render).

    private LocalDateTime agora() {
        return LocalDateTime.now(FUSO);
    }

    private void aplicarExpiracoes(List<Pedido> pedidos) {
        LocalDateTime agora = agora();
        for (Pedido p : pedidos) {
            aplicarExpiracao(p, agora);
        }
    }

    // Regra 1: pendente e o dia/hora sugeridos já passaram -> CANCELADO.
    // Regra 2: aceito, mas 15 min depois do início agendado ainda não foi
    //          iniciado -> FINALIZADO com motivo ATRASO (ambos podem avaliar).
    private void aplicarExpiracao(Pedido p, LocalDateTime agora) {
        if (p.getStatus() == Status.PENDENTE) {
            if (p.getDataSugerida() == null) {
                return;
            }
            LocalTime hora = p.getHoraSugerida() != null ? p.getHoraSugerida() : LocalTime.of(23, 59);
            LocalDateTime limite = LocalDateTime.of(p.getDataSugerida(), hora);

            if (agora.isAfter(limite)) {
                p.setStatus(Status.CANCELADO);
                p.setMotivoEncerramento(MOTIVO_SEM_RESPOSTA);
                pRepository.save(p);
            }
            return;
        }

        if (p.getStatus() == Status.ACEITO) {
            LocalDate dia;
            LocalTime hora;

            Compromisso c = p.getCompromisso();
            if (c != null && c.isAtivo()) {
                dia = c.getDataInicio();
                hora = c.getHoraInicio();
            } else {
                dia = p.getDataSugerida();
                hora = p.getHoraSugerida();
            }

            if (dia == null || hora == null) {
                return;
            }

            LocalDateTime limite = LocalDateTime.of(dia, hora).plusMinutes(TOLERANCIA_MINUTOS);

            if (agora.isAfter(limite)) {
                p.setStatus(Status.FINALIZADO);
                p.setMotivoEncerramento(MOTIVO_ATRASO);
                pRepository.save(p);
            }
        }
    }

    @Transactional
    public void excluir(String id) {
        if (!pRepository.existsById(id)) {
            throw new ResourceNotFoundException("Pedido não encontrado com ID: " + id);
        }
        pRepository.deleteById(id);
    }

    @Transactional
    public PedidoResponseDTO atualizarStatus(String id) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));

        aplicarExpiracao(p, agora());

        if (p.getStatus() == Status.FINALIZADO) {
            throw new BusinessException("O pedido já está concluído e não pode ser atualizado.");
        }

        if (p.getStatus() == Status.PENDENTE) {
            p.setStatus(Status.ACEITO);
        } else if (p.getStatus() == Status.ACEITO) {
            p.setStatus(Status.EM_ANDAMENTO);
        } else if (p.getStatus() == Status.EM_ANDAMENTO) {
            p.setStatus(Status.FINALIZADO);
        }

        return new PedidoResponseDTO(pRepository.save(p));
    }

    @Transactional
    public PedidoResponseDTO recusar(String id) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));

        if (p.getStatus() != Status.PENDENTE) {
            throw new BusinessException("Só é possível recusar um pedido que ainda está pendente.");
        }

        p.setStatus(Status.RECUSADO);
        compromissoService.desativarPorPedido(p.getId());
        return new PedidoResponseDTO(pRepository.save(p));
    }

    @Transactional
    public PedidoResponseDTO cancelar(String id) {
        Pedido p = pRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado. Id: " + id));

        if (p.getStatus() == Status.FINALIZADO || p.getStatus() == Status.CANCELADO
                || p.getStatus() == Status.RECUSADO) {
            throw new BusinessException("Esse pedido não pode mais ser cancelado.");
        }

        p.setStatus(Status.CANCELADO);
        compromissoService.desativarPorPedido(p.getId());
        return new PedidoResponseDTO(pRepository.save(p));
    }

}
