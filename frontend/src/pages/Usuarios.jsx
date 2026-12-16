import { useState } from "react";
import { api } from "../api/index.js";
import { useApp } from "../AppContext.jsx";
import { Erro } from "../components/Feedback.jsx";
import { TIPO_USUARIO } from "../constants.js";

const FORM_VAZIO = { nome: "", email: "", senha: "", confirmar: "", tipo: "usuario" };
const ROTULO_TIPO = { usuario: "Solicitante", tecnico: "Técnico", admin: "Administrador" };

// Tela só para administradores: cadastra novos usuários (POST /api/users).
// A API também recusa quem não é admin (403); esta checagem só evita mostrar
// a tela a quem não pode usá-la.
export default function Usuarios() {
  const { usuarioAtual, usuarios, atualizarUsuarios } = useApp();
  const [form, setForm] = useState(FORM_VAZIO);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (usuarioAtual?.tipo !== "admin") {
    return (
      <section>
        <h1>Acesso restrito</h1>
        <p>Somente administradores podem cadastrar usuários.</p>
      </section>
    );
  }

  const mudar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);

    const nome = form.nome.trim();
    const email = form.email.trim();
    if (!nome) return setErro("Informe o nome do usuário.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErro("Informe um e-mail válido.");
    if (form.senha.length < 8) return setErro("A senha deve ter pelo menos 8 caracteres.");
    if (form.senha !== form.confirmar) return setErro("A confirmação da senha não confere.");
    if (usuarios.some((u) => u.email?.toLowerCase() === email.toLowerCase())) {
      return setErro("Já existe um usuário com esse e-mail.");
    }

    setEnviando(true);
    try {
      await api.createUsuario({ nome, email, senha: form.senha, tipo: form.tipo }, usuarioAtual);
      await atualizarUsuarios();
      setSucesso(`Usuário ${nome} cadastrado como ${ROTULO_TIPO[form.tipo].toLowerCase()}.`);
      setForm(FORM_VAZIO);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section>
      <h1>Usuários</h1>

      <form className="formulario" onSubmit={enviar} noValidate>
        <h2>Novo usuário</h2>
        <div className="formulario__linha">
          <label>
            Nome *
            <input type="text" maxLength={100} autoComplete="off" value={form.nome} onChange={mudar("nome")} />
          </label>
          <label>
            E-mail *
            <input type="email" maxLength={150} autoComplete="off" value={form.email} onChange={mudar("email")} />
          </label>
        </div>
        <div className="formulario__linha">
          <label>
            Senha *
            <input type="password" autoComplete="new-password" value={form.senha} onChange={mudar("senha")} />
          </label>
          <label>
            Confirmar senha *
            <input type="password" autoComplete="new-password" value={form.confirmar} onChange={mudar("confirmar")} />
          </label>
        </div>
        <label>
          Perfil *
          <select value={form.tipo} onChange={mudar("tipo")}>
            {Object.entries(ROTULO_TIPO).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <p className="dica">A pessoa entra com esse e-mail e essa senha. Mínimo de 8 caracteres.</p>

        {erro && <Erro mensagem={erro} />}
        {sucesso && (
          <div className="aviso aviso--sucesso" role="status">
            {sucesso}
          </div>
        )}

        <div className="acoes">
          <button type="submit" className="btn btn--primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Cadastrando…" : "Cadastrar usuário"}
          </button>
        </div>
      </form>

      <h2 className="secao">Usuários cadastrados</h2>
      <div className="tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>#</th>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Perfil</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td className="num">{u.id}</td>
                <td>{u.nome}</td>
                <td>{u.email}</td>
                <td>{TIPO_USUARIO[u.tipo] ?? u.tipo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rodape-tabela">
        {usuarios.length} {usuarios.length === 1 ? "usuário" : "usuários"}
      </p>
    </section>
  );
}
