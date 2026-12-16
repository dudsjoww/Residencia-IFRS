import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Prioridade, StatusChamado } from "../components/Badge.jsx";
import { Carregando, Erro, Vazio } from "../components/Feedback.jsx";
import { ORDENACOES, PRIORIDADES, STATUS_CHAMADO, formatarData } from "../constants.js";
import { useAsync } from "../hooks.js";

export default function ChamadosList() {
  const { categorias, locais } = useApp();
  const [filtros, setFiltros] = useState({ status: "", prioridade: "", local_id: "", categoria_id: "", ordenar: "data" });
  const [busca, setBusca] = useState("");

  // Status, prioridade, local, categoria e ordenação são feitos pela API.
  const { dados, carregando, erro, recarregar } = useAsync(
    () => api.listChamados(filtros),
    [filtros.status, filtros.prioridade, filtros.local_id, filtros.categoria_id, filtros.ordenar],
  );

  // A busca por texto fica no navegador, sobre o que a API devolveu.
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados ?? []).filter((c) => !termo || `${c.titulo} ${c.descricao}`.toLowerCase().includes(termo));
  }, [dados, busca]);

  const mudar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));
  const temFiltro = filtros.status || filtros.prioridade || filtros.local_id || filtros.categoria_id || busca.trim();

  return (
    <section>
      <div className="cabecalho">
        <h1>Chamados</h1>
        <Link to="/chamados/novo" className="btn btn--primario">
          Abrir chamado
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
          Local
          <select value={filtros.local_id} onChange={mudar("local_id")}>
            <option value="">Todos</option>
            {locais.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Categoria
          <select value={filtros.categoria_id} onChange={mudar("categoria_id")}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ordenar por
          <select value={filtros.ordenar} onChange={mudar("ordenar")}>
            {Object.entries(ORDENACOES).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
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
        <Vazio destaque={!temFiltro}>
          {temFiltro
            ? "Nenhum chamado encontrado com esses filtros."
            : "Nenhum chamado ainda. Use “Abrir chamado” para registrar o primeiro."}
        </Vazio>
      )}

      {!carregando && !erro && lista.length > 0 && (
        <>
          <div className="tabela-rolagem">
            <table className="tabela tabela--chamados">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Título</th>
                  <th>Local</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th className="col-opcional">Responsável</th>
                  <th className="col-opcional">Categoria</th>
                  <th className="col-opcional">Aberto em</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id} className={c.status === "cancelado" ? "linha--cancelada" : undefined}>
                    <td className="num">{c.id}</td>
                    <td>
                      <Link to={`/chamados/${c.id}`}>{c.titulo}</Link>
                    </td>
                    <td>{c.local_nome ?? "—"}</td>
                    <td>
                      <Prioridade valor={c.prioridade} />
                    </td>
                    <td>
                      <StatusChamado status={c.status} />
                    </td>
                    <td className="col-opcional">{c.tecnico_nome ?? "—"}</td>
                    <td className="col-opcional">{c.categoria_nome}</td>
                    <td className="col-opcional">{formatarData(c.data_criacao)}</td>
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
