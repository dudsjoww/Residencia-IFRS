import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Erro } from "../components/Feedback.jsx";
import { PRIORIDADES } from "../constants.js";

export default function ChamadoNovo() {
  const navigate = useNavigate();
  const { categorias, locais, usuarioAtual } = useApp();

  const [form, setForm] = useState({ titulo: "", categoria_id: "", local_id: "", descricao: "", prioridade: "media" });
  const [erro, setErro] = useState(null);
  // Campo com problema: recebe aria-invalid, aponta para a mensagem e ganha o foco.
  const [campoErro, setCampoErro] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const refs = { titulo: useRef(null), local_id: useRef(null), categoria_id: useRef(null), descricao: useRef(null) };

  const ID_ERRO = "erro-novo-chamado";
  const ligarErro = (campo) =>
    campoErro === campo ? { "aria-invalid": true, "aria-describedby": ID_ERRO } : {};

  function falhar(campo, mensagem) {
    setErro(mensagem);
    setCampoErro(campo);
    refs[campo]?.current?.focus();
  }

  const mudar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setCampoErro(null);
    if (!form.titulo.trim()) return falhar("titulo", "Informe um título para o chamado.");
    if (!form.local_id) return falhar("local_id", "Escolha o local onde está o problema.");
    if (!form.categoria_id) return falhar("categoria_id", "Escolha a categoria do problema.");
    if (form.descricao.trim().length < 10) return falhar("descricao", "Descreva o problema com pelo menos 10 caracteres.");

    setEnviando(true);
    try {
      const criado = await api.createChamado({
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim(),
        prioridade: form.prioridade,
        categoria_id: Number(form.categoria_id),
        local_id: Number(form.local_id),
        usuario_id: usuarioAtual.id,
      });
      navigate(`/chamados/${criado.id}`);
    } catch (e2) {
      setErro(e2.message);
      setEnviando(false);
    }
  }

  return (
    <section>
      <nav className="trilha" aria-label="Você está em">
        <Link to="/chamados">Chamados</Link> › Novo chamado
      </nav>
      <h1>Novo chamado</h1>

      <form className="formulario" onSubmit={enviar} noValidate>
        <label>
          Título *
          <input ref={refs.titulo} type="text" maxLength={150} value={form.titulo} onChange={mudar("titulo")} placeholder="Ex.: Lâmpada queimada no corredor" {...ligarErro("titulo")} />
        </label>

        <div className="formulario__linha">
          <label>
            Local *
            <select ref={refs.local_id} value={form.local_id} onChange={mudar("local_id")} {...ligarErro("local_id")}>
              <option value="">Selecione…</option>
              {locais.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Categoria *
            <select ref={refs.categoria_id} value={form.categoria_id} onChange={mudar("categoria_id")} {...ligarErro("categoria_id")}>
              <option value="">Selecione…</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Descrição do problema *
          <textarea
            ref={refs.descricao}
            {...ligarErro("descricao")}
            rows={5}
            maxLength={500}
            value={form.descricao}
            onChange={mudar("descricao")}
            placeholder="Descreva o que está acontecendo e onde (mínimo de 10 caracteres)…"
          />
          <span className="contador">{form.descricao.length} / 500</span>
        </label>

        <fieldset>
          <legend>Prioridade</legend>
          <div className="opcoes">
            {Object.entries(PRIORIDADES).map(([valor, rotulo]) => (
              <label key={valor} className="opcao">
                <input type="radio" name="prioridade" value={valor} checked={form.prioridade === valor} onChange={mudar("prioridade")} />
                {rotulo}
              </label>
            ))}
          </div>
        </fieldset>

        <p className="dica">O chamado fica registrado em nome de {usuarioAtual?.nome}.</p>

        {erro && <Erro mensagem={erro} id={ID_ERRO} />}

        <div className="acoes">
          <Link to="/chamados" className="btn">
            Cancelar
          </Link>
          <button type="submit" className="btn btn--primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Enviando…" : "Abrir chamado"}
          </button>
        </div>
      </form>
    </section>
  );
}
