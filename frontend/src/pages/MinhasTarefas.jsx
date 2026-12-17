import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Atrasada, StatusTarefa } from "../components/Badge.jsx";
import { Carregando, Erro, Vazio } from "../components/Feedback.jsx";
import { formatarData, podeAtender, tarefaAtrasada } from "../constants.js";
import { useAsync } from "../hooks.js";

const ABAS = [
  { id: "pendente", rotulo: "Pendentes" },
  { id: "em_andamento", rotulo: "Em andamento" },
  { id: "atrasada", rotulo: "Atrasadas" },
  { id: "concluida", rotulo: "Concluídas" },
];

// Cada tarefa cai em uma única aba: se está atrasada, vai para "Atrasadas".
function abaDaTarefa(t) {
  return tarefaAtrasada(t) ? "atrasada" : t.status;
}

export default function MinhasTarefas() {
  const { recursos, usuarioAtual } = useApp();
  const [aba, setAba] = useState("pendente");
  const refsAbas = useRef({});

  // Setas, Home e End movem entre as abas (padrão de abas da WAI-ARIA).
  function teclaNaAba(e) {
    const i = ABAS.findIndex((a) => a.id === aba);
    const destino = {
      ArrowRight: (i + 1) % ABAS.length,
      ArrowLeft: (i - 1 + ABAS.length) % ABAS.length,
      Home: 0,
      End: ABAS.length - 1,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const proxima = ABAS[destino].id;
    setAba(proxima);
    refsAbas.current[proxima]?.focus();
  }
  const [erroAcao, setErroAcao] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const tarefas = useAsync(
    // Só a equipe técnica tem tarefas (a API recusa a lista para solicitantes).
    () =>
      recursos.tarefas && podeAtender(usuarioAtual)
        ? api.listTarefas({ responsavel_id: usuarioAtual.id })
        : Promise.resolve([]),
    [usuarioAtual?.id],
  );
  const chamados = useAsync(() => (recursos.tarefas ? api.listChamados() : Promise.resolve([])), []);

  if (!recursos.tarefas) {
    return (
      <section>
        <h1>Minhas tarefas</h1>
        <p className="aviso">As tarefas não estão disponíveis nesta versão da API.</p>
      </section>
    );
  }

  const chamadoPorId = Object.fromEntries((chamados.dados ?? []).map((c) => [c.id, c]));
  // Tarefas de chamados cancelados não podem mais ser feitas: saem da lista.
  const minhas = (tarefas.dados ?? []).filter((t) => t.chamado_status !== "cancelado");
  const contagem = Object.fromEntries(ABAS.map((a) => [a.id, minhas.filter((t) => abaDaTarefa(t) === a.id).length]));
  const visiveis = minhas.filter((t) => abaDaTarefa(t) === aba).sort((a, b) => a.prazo.localeCompare(b.prazo));

  async function mudar(tarefa, status) {
    setErroAcao(null);
    setOcupado(true);
    try {
      await api.updateTarefa(tarefa.id, { status });
    } catch (e) {
      setErroAcao(e.message);
    } finally {
      setOcupado(false);
      tarefas.recarregar();
    }
  }

  return (
    <section>
      <div className="cabecalho">
        <h1>Minhas tarefas</h1>
        {usuarioAtual && <span className="dica">Mostrando as tarefas de {usuarioAtual.nome}</span>}
      </div>

      {!podeAtender(usuarioAtual) && (
        <p className="aviso">Tarefas são atribuídas à equipe técnica. No modo demonstração, escolha um técnico no seletor do topo.</p>
      )}

      <div className="abas" role="tablist" aria-label="Situação das tarefas">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            ref={(el) => (refsAbas.current[a.id] = el)}
            aria-selected={aba === a.id}
            aria-controls="painel-tarefas"
            tabIndex={aba === a.id ? 0 : -1}
            onKeyDown={teclaNaAba}
            className={`aba ${aba === a.id ? "aba--ativa" : ""}`}
            onClick={() => setAba(a.id)}
          >
            {a.rotulo} <span className="aba__contagem">{contagem[a.id]}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="painel-tarefas" aria-labelledby={`aba-${aba}`}>
      {erroAcao && <Erro mensagem={erroAcao} />}
      {tarefas.carregando && !tarefas.dados && <Carregando />}
      {tarefas.erro && <Erro mensagem={tarefas.erro} aoTentarDeNovo={tarefas.recarregar} />}
      {tarefas.dados && visiveis.length === 0 && <Vazio destaque>Nenhuma tarefa nesta aba.</Vazio>}

      <ul className="lista-cartoes">
        {visiveis.map((t) => {
          const atrasada = tarefaAtrasada(t);
          const ch = chamadoPorId[t.chamado_id];
          return (
            <li key={t.id} className={`cartao tarefa ${atrasada ? "tarefa--atrasada" : ""}`}>
              <div className="tarefa__texto">
                <strong>{t.descricao}</strong>
                <span className="dica">
                  <Link to={`/chamados/${t.chamado_id}`}>Chamado #{t.chamado_id}</Link>
                  {ch ? ` · ${ch.titulo}` : ""}
                </span>
                <span className={atrasada ? "prazo prazo--atrasado" : "prazo"}>Prazo: {formatarData(t.prazo)}</span>
              </div>
              <div className="tarefa__lado">
                <span>
                  <StatusTarefa status={t.status} /> {atrasada && <Atrasada />}
                </span>
                {t.status === "pendente" && (
                  <button type="button" className="btn" disabled={ocupado} onClick={() => mudar(t, "em_andamento")}>
                    Iniciar tarefa
                  </button>
                )}
                {t.status === "em_andamento" && (
                  <button type="button" className="btn btn--primario" disabled={ocupado} onClick={() => mudar(t, "concluida")}>
                    Concluir tarefa
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      </div>
    </section>
  );
}
