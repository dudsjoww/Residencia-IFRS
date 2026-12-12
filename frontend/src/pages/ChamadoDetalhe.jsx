import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, modoDemonstracao } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Atrasada, Prioridade, StatusChamado, StatusTarefa } from "../components/Badge.jsx";
import { Carregando, Erro, Vazio } from "../components/Feedback.jsx";
import { PROXIMOS_STATUS, TIPO_USUARIO, formatarData, podeAtender, tarefaAtrasada } from "../constants.js";
import { useAsync } from "../hooks.js";

export default function ChamadoDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { recursos, nomeCategoria, nomeUsuario, usuarioAtual, tecnicos } = useApp();

  const chamado = useAsync(() => api.getChamado(id), [id]);
  const comentarios = useAsync(() => api.listComentarios(id), [id]);
  const tarefas = useAsync(() => (recursos.tarefas ? api.listTarefasDoChamado(id) : Promise.resolve([])), [id]);

  const [erroAcao, setErroAcao] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [novoComentario, setNovoComentario] = useState("");
  const [novoTecnico, setNovoTecnico] = useState("");
  const [novaTarefa, setNovaTarefa] = useState({ descricao: "", prazo: "", responsavel_id: "" });

  // Roda uma ação, mostra o erro da API (se houver) e recarrega os dados.
  async function executar(acao, { recarregar = true } = {}) {
    setErroAcao(null);
    setOcupado(true);
    try {
      await acao();
    } catch (e) {
      setErroAcao(e.message);
    } finally {
      setOcupado(false);
      if (recarregar) {
        chamado.recarregar();
        comentarios.recarregar();
        tarefas.recarregar();
      }
    }
  }

  if (chamado.carregando && !chamado.dados) return <Carregando />;
  if (chamado.erro) return <Erro mensagem={chamado.erro} aoTentarDeNovo={chamado.recarregar} />;

  const c = chamado.dados;
  const listaComentarios = comentarios.dados ?? [];
  const listaTarefas = tarefas.dados ?? [];
  const atende = podeAtender(usuarioAtual);
  const pendentes = listaTarefas.filter((t) => t.status !== "concluida").length;
  const proximos = PROXIMOS_STATUS[c.status] ?? [];
  // Só a equipe técnica cria e movimenta tarefas (a API também recusa os demais).
  const aceitaTarefas = recursos.tarefas && atende && (c.status === "aberto" || c.status === "em_andamento");
  // A API real já devolve os nomes; no modo demonstração eles vêm da lista de usuários.
  const nomeTecnico = c.tecnico_id ? (c.tecnico_nome ?? nomeUsuario(c.tecnico_id)) : null;

  // Quem inicia o atendimento assume o chamado, se ninguém foi escolhido antes.
  const mudarStatus = (para) =>
    executar(() =>
      api.updateChamado(c.id, c.tecnico_id ? { status: para } : { status: para, tecnico_id: usuarioAtual.id }),
    );

  // Finalizar direto do atendimento: passa por "resolvido" e já fecha.
  const finalizar = () => {
    if (!window.confirm("Finalizar este chamado? Depois de fechado ele não pode ser reaberto.")) return;
    executar(async () => {
      await api.updateChamado(c.id, { status: "resolvido" });
      await api.updateChamado(c.id, { status: "fechado" });
    });
  };

  // Tarefa sem responsável: quem inicia assume.
  const iniciarTarefa = (t) =>
    executar(() =>
      api.updateTarefa(
        t.id,
        t.responsavel_id ? { status: "em_andamento" } : { status: "em_andamento", responsavel_id: usuarioAtual.id },
      ),
    );

  const trocarTecnico = (e) => {
    e.preventDefault();
    executar(async () => {
      await api.updateChamado(c.id, { tecnico_id: Number(novoTecnico) });
      setNovoTecnico("");
    });
  };

  const excluir = () => {
    if (!window.confirm("Excluir este chamado? Essa ação não pode ser desfeita.")) return;
    executar(
      async () => {
        await api.deleteChamado(c.id);
        navigate("/chamados", { replace: true });
      },
      { recarregar: false },
    );
  };

  const comentar = (e) => {
    e.preventDefault();
    if (!novoComentario.trim()) return;
    executar(async () => {
      await api.createComentario(c.id, { usuario_id: usuarioAtual.id, mensagem: novoComentario.trim() });
      setNovoComentario("");
    });
  };

  const criarTarefa = (e) => {
    e.preventDefault();
    executar(async () => {
      await api.createTarefa(c.id, {
        descricao: novaTarefa.descricao,
        prazo: novaTarefa.prazo,
        responsavel_id: novaTarefa.responsavel_id ? Number(novaTarefa.responsavel_id) : c.tecnico_id,
      });
      setNovaTarefa({ descricao: "", prazo: "", responsavel_id: "" });
    });
  };

  return (
    <section>
      <nav className="trilha" aria-label="Você está em">
        <Link to="/chamados">Chamados</Link> › #{c.id}
      </nav>

      <div className="cabecalho">
        <h1>
          {c.titulo}
          <span className="titulo-selos">
            <StatusChamado status={c.status} />
            <Prioridade valor={c.prioridade} />
          </span>
        </h1>
      </div>

      <div className="grade-detalhe">
        <div className="cartao">
          <dl className="info">
            <dt>Número</dt>
            <dd>#{c.id}</dd>
            <dt>Categoria</dt>
            <dd>{c.categoria_nome ?? nomeCategoria(c.categoria_id)}</dd>
            <dt>Solicitante</dt>
            <dd>{c.usuario_nome ?? nomeUsuario(c.usuario_id)}</dd>
            <dt>Técnico</dt>
            <dd>{nomeTecnico ?? "Ninguém assumiu ainda"}</dd>
            <dt>Aberto em</dt>
            <dd>{formatarData(c.data_criacao)}</dd>
          </dl>
          <p className="descricao">{c.descricao}</p>
        </div>

        <div className="cartao">
          <h2>Ações</h2>
          {proximos.length === 0 && <p className="dica">Este chamado está fechado e não pode mais mudar de status.</p>}

          {proximos.map((p) => {
            const travadoPorTarefas = p.para === "resolvido" && pendentes > 0;
            return (
              <button
                key={p.para}
                type="button"
                className={`btn btn--bloco ${p.primario ? "btn--primario" : ""}`}
                disabled={!atende || ocupado || travadoPorTarefas}
                onClick={() => mudarStatus(p.para)}
              >
                {p.rotulo}
              </button>
            );
          })}

          {c.status === "em_andamento" && (
            <button type="button" className="btn btn--bloco" disabled={!atende || ocupado || pendentes > 0} onClick={finalizar}>
              Finalizar chamado
            </button>
          )}
          {c.status === "aberto" && atende && <p className="dica">Inicie o atendimento para poder finalizar o chamado.</p>}

          {proximos.length > 0 && !atende && (
            <p className="dica">
              Só técnicos e administradores mudam o status.{" "}
              {modoDemonstracao ? "Escolha um técnico no seletor do topo." : "Entre com uma conta de técnico."}
            </p>
          )}
          {proximos.some((p) => p.para === "resolvido") && pendentes > 0 && (
            <p className="dica">
              {pendentes} {pendentes === 1 ? "tarefa pendente" : "tarefas pendentes"}. Conclua todas para resolver ou finalizar o chamado.
            </p>
          )}

          {atende && c.status !== "fechado" && (
            <form className="troca-tecnico" onSubmit={trocarTecnico}>
              <label>
                {c.tecnico_id ? "Trocar técnico responsável" : "Escolher técnico responsável"}
                <select value={novoTecnico} onChange={(e) => setNovoTecnico(e.target.value)}>
                  <option value="">Selecione…</option>
                  {tecnicos
                    .filter((u) => u.id !== c.tecnico_id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                </select>
              </label>
              <button type="submit" className="btn btn--bloco" disabled={ocupado || !novoTecnico}>
                {c.tecnico_id ? "Reatribuir" : "Atribuir"}
              </button>
            </form>
          )}

          {atende &&
            (listaComentarios.length === 0 ? (
              <button type="button" className="btn btn--perigo btn--bloco" disabled={ocupado} onClick={excluir}>
                Excluir chamado
              </button>
            ) : (
              <p className="dica">Chamados com comentários não podem ser excluídos.</p>
            ))}
        </div>
      </div>

      {erroAcao && <Erro mensagem={erroAcao} />}

      <h2 className="secao">Comentários</h2>
      {comentarios.carregando && !comentarios.dados && <Carregando />}
      {comentarios.erro && <Erro mensagem={comentarios.erro} aoTentarDeNovo={comentarios.recarregar} />}
      {comentarios.dados && listaComentarios.length === 0 && <Vazio>Nenhum comentário ainda.</Vazio>}
      {listaComentarios.length > 0 && (
        <ul className="comentarios">
          {listaComentarios.map((m) => (
            <li key={m.id} className="cartao comentario">
              <span className="dica">
                <b>{m.usuario_nome}</b>
                {m.tipo_usuario ? ` (${TIPO_USUARIO[m.tipo_usuario] ?? m.tipo_usuario})` : ""} · {formatarData(m.data_criacao)}
              </span>
              <p>{m.mensagem}</p>
            </li>
          ))}
        </ul>
      )}
      <form className="formulario formulario--tarefa" onSubmit={comentar}>
        <label>
          Novo comentário
          <textarea rows={3} maxLength={500} value={novoComentario} onChange={(e) => setNovoComentario(e.target.value)} placeholder="Escreva uma atualização ou pergunta…" />
        </label>
        <div className="acoes">
          <button type="submit" className="btn btn--primario" disabled={ocupado || !novoComentario.trim()}>
            Comentar
          </button>
        </div>
      </form>

      {recursos.tarefas && (
        <>
          <h2 className="secao">Tarefas do chamado</h2>
          {tarefas.carregando && !tarefas.dados && <Carregando />}
          {tarefas.erro && <Erro mensagem={tarefas.erro} aoTentarDeNovo={tarefas.recarregar} />}
          {tarefas.dados && listaTarefas.length === 0 && <Vazio>Nenhuma tarefa criada ainda.</Vazio>}

          {listaTarefas.length > 0 && (
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Responsável</th>
                    <th>Prazo</th>
                    <th>Status</th>
                    {atende && <th>Ação</th>}
                  </tr>
                </thead>
                <tbody>
                  {listaTarefas.map((t) => (
                    <tr key={t.id}>
                      <td>{t.descricao}</td>
                      <td>{t.responsavel_id ? (t.responsavel_nome ?? nomeUsuario(t.responsavel_id)) : "—"}</td>
                      <td>{formatarData(t.prazo)}</td>
                      <td>
                        <StatusTarefa status={t.status} /> {tarefaAtrasada(t) && <Atrasada />}
                      </td>
                      {atende && (
                        <td>
                          {t.status === "pendente" && (
                            <button type="button" className="btn btn--pequeno" disabled={ocupado} onClick={() => iniciarTarefa(t)}>
                              Iniciar
                            </button>
                          )}
                          {t.status === "em_andamento" && (
                            <button type="button" className="btn btn--pequeno btn--primario" disabled={ocupado} onClick={() => executar(() => api.updateTarefa(t.id, { status: "concluida" }))}>
                              Concluir
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {aceitaTarefas && (
            <form className="formulario formulario--tarefa" onSubmit={criarTarefa}>
              <h3>Nova tarefa</h3>
              <div className="formulario__linha formulario__linha--tres">
                <label>
                  Descrição *
                  <input type="text" value={novaTarefa.descricao} onChange={(e) => setNovaTarefa((n) => ({ ...n, descricao: e.target.value }))} placeholder="Ex.: Comprar material" />
                </label>
                <label>
                  Prazo *
                  <input type="date" value={novaTarefa.prazo} onChange={(e) => setNovaTarefa((n) => ({ ...n, prazo: e.target.value }))} />
                </label>
                <label>
                  Responsável
                  <select value={novaTarefa.responsavel_id} onChange={(e) => setNovaTarefa((n) => ({ ...n, responsavel_id: e.target.value }))}>
                    <option value="">{nomeTecnico ? `Padrão: ${nomeTecnico}` : "Selecione…"}</option>
                    {tecnicos.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="acoes">
                <button type="submit" className="btn btn--primario" disabled={ocupado}>
                  + Adicionar tarefa
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
