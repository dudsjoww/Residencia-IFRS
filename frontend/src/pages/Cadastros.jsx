import { useRef, useState } from "react";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Erro, Vazio } from "../components/Feedback.jsx";

// Um cadastro simples (nome + descrição) com lista, edição e exclusão.
// Serve para locais e para categorias: só muda o texto e as chamadas da API.
function Cadastro({ titulo, singular, plural, artigo, maximoNome, itens, criar, atualizar, excluir, aoMudar }) {
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ nome: "", descricao: "" });
  const [confirmando, setConfirmando] = useState(null);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const campoNome = useRef(null);

  const mudar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  function limpar() {
    setEditando(null);
    setForm({ nome: "", descricao: "" });
    setErro(null);
  }

  function comecarEdicao(item) {
    setEditando(item);
    setForm({ nome: item.nome, descricao: item.descricao ?? "" });
    setConfirmando(null);
    setErro(null);
    setSucesso(null);
    campoNome.current?.focus();
  }

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);

    const nome = form.nome.trim();
    const descricao = form.descricao.trim();
    if (!nome) return setErro(`Informe o nome d${artigo} ${singular}.`);
    if (itens.some((i) => i.id !== editando?.id && i.nome.toLowerCase() === nome.toLowerCase())) {
      return setErro(`Já existe ${artigo === "o" ? "um" : "uma"} ${singular} com esse nome.`);
    }

    setEnviando(true);
    try {
      if (editando) await atualizar(editando.id, { nome, descricao });
      else await criar({ nome, descricao });
      await aoMudar();
      setSucesso(editando ? `"${nome}" atualizad${artigo}.` : `"${nome}" cadastrad${artigo}.`);
      setEditando(null);
      setForm({ nome: "", descricao: "" });
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarExclusao(item) {
    setErro(null);
    setSucesso(null);
    try {
      await excluir(item.id);
      await aoMudar();
      setSucesso(`"${item.nome}" excluíd${artigo}.`);
      if (editando?.id === item.id) limpar();
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setConfirmando(null);
    }
  }

  return (
    <section aria-labelledby={`cad-${singular}`}>
      <h2 className="secao" id={`cad-${singular}`}>
        {titulo}
      </h2>

      <form className="formulario" onSubmit={enviar} noValidate>
        <h3>{editando ? `Editar ${singular}` : `Novo ${singular}`}</h3>
        <div className="formulario__linha">
          <label>
            Nome *
            <input
              ref={campoNome}
              type="text"
              maxLength={maximoNome}
              autoComplete="off"
              value={form.nome}
              onChange={mudar("nome")}
            />
          </label>
          <label>
            Descrição
            <input type="text" autoComplete="off" value={form.descricao} onChange={mudar("descricao")} />
          </label>
        </div>

        {erro && <Erro mensagem={erro} />}
        {sucesso && (
          <div className="aviso aviso--sucesso" role="status">
            {sucesso}
          </div>
        )}

        <div className="acoes">
          {editando && (
            <button type="button" className="btn" onClick={limpar}>
              Cancelar edição
            </button>
          )}
          <button type="submit" className="btn btn--primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Salvando…" : editando ? "Salvar alterações" : `Cadastrar ${singular}`}
          </button>
        </div>
      </form>

      {itens.length === 0 ? (
        <Vazio>Nenhum item cadastrado ainda.</Vazio>
      ) : (
        <>
          <div className="tabela-rolagem">
            <table className="tabela tabela--cadastro">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th className="col-opcional">Descrição</th>
                  <th className="numero">Chamados</th>
                  <th>
                    <span className="so-leitor">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {itens.map((item) => (
                  <tr key={item.id} className={editando?.id === item.id ? "linha--editando" : undefined}>
                    <td>{item.nome}</td>
                    <td className="col-opcional">{item.descricao || "—"}</td>
                    <td className="numero">{item.total_chamados ?? 0}</td>
                    <td className="cadastro__acoes">
                      {confirmando === item.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn--pequeno btn--perigo"
                            onClick={() => confirmarExclusao(item)}
                          >
                            Confirmar exclusão
                          </button>
                          <button type="button" className="btn btn--pequeno" onClick={() => setConfirmando(null)}>
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn--pequeno"
                            onClick={() => comecarEdicao(item)}
                            aria-label={`Editar ${item.nome}`}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn--pequeno"
                            onClick={() => {
                              setConfirmando(item.id);
                              setSucesso(null);
                              setErro(null);
                            }}
                            aria-label={`Excluir ${item.nome}`}
                          >
                            Excluir
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rodape-tabela">
            {itens.length} {itens.length === 1 ? singular : plural}
          </p>
        </>
      )}
    </section>
  );
}

// Tela só para administradores: manter os locais e as categorias usados nos
// chamados. A API também recusa quem não é admin (403).
export default function Cadastros() {
  const { usuarioAtual, locais, categorias, atualizarCadastros } = useApp();

  if (usuarioAtual?.tipo !== "admin") {
    return (
      <section>
        <h1>Acesso restrito</h1>
        <p>Somente administradores podem alterar locais e categorias.</p>
      </section>
    );
  }

  return (
    <>
      <h1>Locais e categorias</h1>
      <p className="dica">
        Locais e categorias que já têm chamados não podem ser excluídos, mas o nome e a descrição podem ser
        alterados a qualquer momento: os chamados antigos passam a mostrar o nome novo.
      </p>

      <Cadastro
        titulo="Locais"
        singular="local"
        plural="locais"
        artigo="o"
        maximoNome={100}
        itens={locais}
        criar={(d) => api.createLocal(d, usuarioAtual)}
        atualizar={(id, d) => api.updateLocal(id, d, usuarioAtual)}
        excluir={(id) => api.deleteLocal(id, usuarioAtual)}
        aoMudar={atualizarCadastros}
      />

      <Cadastro
        titulo="Categorias"
        singular="categoria"
        plural="categorias"
        artigo="a"
        maximoNome={80}
        itens={categorias}
        criar={(d) => api.createCategoria(d, usuarioAtual)}
        atualizar={(id, d) => api.updateCategoria(id, d, usuarioAtual)}
        excluir={(id) => api.deleteCategoria(id, usuarioAtual)}
        aoMudar={atualizarCadastros}
      />
    </>
  );
}
