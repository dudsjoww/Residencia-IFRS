import { useState } from "react";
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
  const [enviando, setEnviando] = useState(false);

  const mudar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    if (!form.titulo.trim()) return setErro("Informe um título para o chamado.");
    if (!form.categoria_id) return setErro("Escolha a categoria do problema.");
    if (!form.local_id) return setErro("Escolha o local onde está o problema.");
    if (form.descricao.trim().length < 10) return setErro("Descreva o problema com pelo menos 10 caracteres.");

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
          <input type="text" maxLength={150} value={form.titulo} onChange={mudar("titulo")} placeholder="Ex.: Lâmpada queimada no corredor" />
        </label>

        <div className="formulario__linha">
          <label>
            Local *
            <select value={form.local_id} onChange={mudar("local_id")}>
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
            <select value={form.categoria_id} onChange={mudar("categoria_id")}>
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

        {erro && <Erro mensagem={erro} />}

        <div className="acoes">
          <Link to="/chamados" className="btn">
            Cancelar
          </Link>
          <button type="submit" className="btn btn--primario" disabled={enviando}>
            {enviando ? "Enviando…" : "Abrir chamado"}
          </button>
        </div>
      </form>
    </section>
  );
}
