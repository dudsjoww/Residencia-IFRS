import { Link, Navigate, NavLink, Outlet } from "react-router-dom";
import { useApp } from "../AppContext.jsx";
import { modoDemonstracao, reiniciarDemonstracao } from "../api/index.js";
import { TIPO_USUARIO, podeAtender } from "../constants.js";
import { Carregando, Erro } from "./Feedback.jsx";

export default function Layout() {
  const { logado, sair, recursos, usuarios, usuarioAtual, trocarUsuarioDemo, carregando, erro, recarregar } = useApp();

  if (!logado) return <Navigate to="/login" replace />;

  return (
    <>
      {modoDemonstracao && (
        <div className="demo">
          <span className="demo__longo">Modo demonstração: os dados são simulados neste navegador.</span>
          <span className="demo__curto">Modo demonstração.</span>{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              reiniciarDemonstracao();
              window.location.reload();
            }}
          >
            Reiniciar dados
          </button>
        </div>
      )}

      <header className="topo">
        <div className="topo__conteudo">
          <Link to="/chamados" className="marca" aria-label="Prumo, ir para os chamados">
            <img className="marca__logo" src="/prumo-logo.svg" alt="" width="115" height="28" />
            <img className="marca__simbolo" src="/prumo-simbolo.svg" alt="" width="32" height="32" />
          </Link>

          <nav className="menu" aria-label="Principal">
            <NavLink to="/chamados">Chamados</NavLink>
            {recursos.tarefas && podeAtender(usuarioAtual) && <NavLink to="/tarefas">Tarefas</NavLink>}
            {podeAtender(usuarioAtual) && <NavLink to="/relatorios">Relatórios</NavLink>}
            {usuarioAtual?.tipo === "admin" && <NavLink to="/cadastros">Cadastros</NavLink>}
            {usuarioAtual?.tipo === "admin" && <NavLink to="/usuarios">Usuários</NavLink>}
          </nav>

          {modoDemonstracao ? (
            <label className="usuario">
              <span className="so-leitor">Você é</span>
              <select
                value={usuarioAtual?.id ?? ""}
                onChange={(e) => trocarUsuarioDemo(Number(e.target.value))}
                disabled={usuarios.length === 0}
              >
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome} ({TIPO_USUARIO[u.tipo] ?? u.tipo})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="usuario">
              <span className="usuario__nome">
                {usuarioAtual?.nome} ({TIPO_USUARIO[usuarioAtual?.tipo] ?? usuarioAtual?.tipo})
              </span>
              <button type="button" className="btn btn--pequeno" onClick={sair}>
                Sair
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="pagina">
        {carregando && <Carregando texto="Conectando à API…" />}
        {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}
        {!carregando && !erro && <Outlet />}
      </main>
    </>
  );
}
