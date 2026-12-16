import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Carregando, Erro, Vazio } from "../components/Feedback.jsx";
import { PRIORIDADES, STATUS_CHAMADO, STATUS_TAREFA, formatarData, podeAtender } from "../constants.js";
import { useAsync } from "../hooks.js";

// Tabela simples "nome → quantidade", na ordem das chaves informadas.
function Contagem({ titulo, rotulos, valores }) {
  const linhas = Object.entries(rotulos).map(([chave, rotulo]) => [rotulo, valores?.[chave] ?? 0]);
  const maior = Math.max(1, ...linhas.map(([, qtd]) => qtd));
  return (
    <div className="cartao">
      <h3>{titulo}</h3>
      <table className="tabela tabela--compacta">
        <tbody>
          {linhas.map(([rotulo, qtd]) => (
            <tr key={rotulo}>
              <td>
                {rotulo}
                <span className="barra" style={{ "--v": qtd / maior }} aria-hidden="true" />
              </td>
              <td className="numero">{qtd}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Relatorios() {
  const { usuarioAtual } = useApp();
  const permitido = podeAtender(usuarioAtual);

  const resumo = useAsync(() => (permitido ? api.getRelatorio() : Promise.resolve(null)), [permitido]);
  const atrasadas = useAsync(() => (permitido ? api.listTarefasAtrasadas() : Promise.resolve([])), [permitido]);

  if (!permitido) {
    return (
      <section>
        <h1>Relatórios</h1>
        <p className="aviso">Acesso restrito: os relatórios são da equipe técnica e da administração.</p>
      </section>
    );
  }

  if (resumo.carregando && !resumo.dados) return <Carregando />;
  if (resumo.erro) return <Erro mensagem={resumo.erro} aoTentarDeNovo={resumo.recarregar} />;

  const r = resumo.dados;
  const totalChamados = Object.values(r.chamados_por_status).reduce((a, b) => a + b, 0);
  const categorias = Object.fromEntries(Object.keys(r.chamados_por_categoria).map((nome) => [nome, nome]));
  const listaAtrasadas = atrasadas.dados ?? [];

  return (
    <section>
      <div className="cabecalho">
        <h1>Relatórios</h1>
        <span className="dica">{totalChamados} {totalChamados === 1 ? "chamado" : "chamados"} no total</span>
      </div>

      <ul className="indicadores">
        {Object.entries(STATUS_CHAMADO).map(([chave, rotulo]) => (
          <li key={chave} className="indicador">
            <span className="indicador__valor">{r.chamados_por_status[chave] ?? 0}</span>
            <span className={`badge badge--${chave}`}>{rotulo}</span>
          </li>
        ))}
      </ul>

      <div className="grade-relatorios">
        <Contagem titulo="Chamados por categoria" rotulos={categorias} valores={r.chamados_por_categoria} />
        <Contagem titulo="Chamados por prioridade" rotulos={PRIORIDADES} valores={r.chamados_por_prioridade} />
        <Contagem titulo="Tarefas por status" rotulos={STATUS_TAREFA} valores={r.tarefas_por_status} />
      </div>

      <h2 className="secao">Carga da equipe técnica</h2>
      <div className="tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Técnico</th>
              <th className="numero">Chamados em andamento</th>
              <th className="numero">Tarefas abertas</th>
              <th className="numero">Tarefas atrasadas</th>
            </tr>
          </thead>
          <tbody>
            {r.carga_por_tecnico.map((t) => (
              <tr key={t.id}>
                <td>{t.nome}</td>
                <td className="numero">{t.chamados_em_andamento}</td>
                <td className="numero">{t.tarefas_abertas}</td>
                <td className={t.tarefas_atrasadas > 0 ? "numero prazo--atrasado" : "numero"}>{t.tarefas_atrasadas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="secao">Tarefas atrasadas</h2>
      {atrasadas.erro && <Erro mensagem={atrasadas.erro} aoTentarDeNovo={atrasadas.recarregar} />}
      {atrasadas.dados && listaAtrasadas.length === 0 && <Vazio>Nenhuma tarefa atrasada.</Vazio>}
      {listaAtrasadas.length > 0 && (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Tarefa</th>
                <th>Chamado</th>
                <th>Responsável</th>
                <th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              {listaAtrasadas.map((t) => (
                <tr key={t.id}>
                  <td>{t.descricao}</td>
                  <td>
                    <Link to={`/chamados/${t.chamado_id}`}>#{t.chamado_id}</Link> {t.chamado_titulo}
                  </td>
                  <td>{t.responsavel_nome ?? "—"}</td>
                  <td className="prazo--atrasado">{formatarData(t.prazo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
