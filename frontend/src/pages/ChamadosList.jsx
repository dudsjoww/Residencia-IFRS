import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Prioridade, StatusChamado } from "../components/Badge.jsx";
import { Carregando, Erro, Vazio } from "../components/Feedback.jsx";
import { PRIORIDADES, STATUS_CHAMADO, formatarData } from "../constants.js";
import { useAsync } from "../hooks.js";

export default function ChamadosList() {
  const { categorias } = useApp();
  const [filtros, setFiltros] = useState({ status: "", prioridade: "", categoria: "" });
  const [busca, setBusca] = useState("");

  const { dados, carregando, erro, recarregar } = useAsync(() => api.listChamados(), []);

  // A API ainda não filtra no servidor: os filtros são aplicados aqui.
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados ?? []).filter(
      (c) =>
        (!filtros.status || c.status === filtros.status) &&
        (!filtros.prioridade || c.prioridade === filtros.prioridade) &&
        (!filtros.categoria || c.categoria_nome === filtros.categoria) &&
        (!termo || `${c.titulo} ${c.descricao}`.toLowerCase().includes(termo)),
    );
  }, [dados, filtros, busca]);

  const mudar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));

  return (
    <section>
      <div className="cabecalho">
        <h1>Chamados</h1>
        <Link to="/chamados/novo" className="btn btn--primario">
          + Novo chamado
        </Link>
      </div>

      <form className="filtros" onSubmit={(e) => e.preventDefault()} aria-label="Filtros">
        <label>
          Status
          <select value={filtros.status} onChange={mudar("status")}>
            <option value="">Todos</option>
            {Object.entries(STATUS_CHAMADO).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prioridade
          <select value={filtros.prioridade} onChange={mudar("prioridade")}>
            <option value="">Todas</option>
            {Object.entries(PRIORIDADES).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Categoria
          <select value={filtros.categoria} onChange={mudar("categoria")}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.nome}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="filtros__busca">
          Buscar
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Título ou descrição" />
        </label>
      </form>

      {carregando && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}

      {!carregando && !erro && lista.length === 0 && (
        <Vazio>
          {(dados ?? []).length === 0
            ? "Nenhum chamado ainda. Clique em “+ Novo chamado” para abrir o primeiro."
            : "Nenhum chamado encontrado com esses filtros."}
        </Vazio>
      )}

      {!carregando && !erro && lista.length > 0 && (
        <>
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Título</th>
                  <th>Categoria</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Solicitante</th>
                  <th>Aberto em</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td className="num">{c.id}</td>
                    <td>
                      <Link to={`/chamados/${c.id}`}>{c.titulo}</Link>
                    </td>
                    <td>{c.categoria_nome}</td>
                    <td>
                      <Prioridade valor={c.prioridade} />
                    </td>
                    <td>
                      <StatusChamado status={c.status} />
                    </td>
                    <td>{c.usuario_nome}</td>
                    <td>{formatarData(c.data_criacao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rodape-tabela">
            {lista.length} {lista.length === 1 ? "chamado" : "chamados"}
          </p>
        </>
      )}
    </section>
  );
}
