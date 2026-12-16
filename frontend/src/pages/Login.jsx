import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useApp } from "../AppContext.jsx";
import { Erro } from "../components/Feedback.jsx";

export default function Login() {
  const { logado, entrar } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (logado) return <Navigate to="/chamados" replace />;

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    if (!email.trim() || !senha) {
      setErro("Informe o e-mail e a senha.");
      return;
    }
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
      navigate("/chamados", { replace: true });
    } catch (e2) {
      setErro(e2.message);
      setEnviando(false);
    }
  }

  return (
    <main className="tela-login">
      <aside className="login__lado">
        <img src="/prumo-logo-negativo.svg" alt="Prumo" width="196" height="56" />
        <p>Chamados de manutenção, do pedido à solução.</p>
      </aside>
      <form className="cartao login" onSubmit={enviar} noValidate>
        <img className="login__logo" src="/prumo-logo.svg" alt="Prumo" width="164" height="40" />
        <h1>Entrar</h1>
        <p className="dica">Use o e-mail e a senha cadastrados pelo administrador.</p>
        <label>
          E-mail
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} {...(erro ? { "aria-invalid": true, "aria-describedby": "erro-login" } : {})} />
        </label>
        <label>
          Senha
          <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} {...(erro ? { "aria-invalid": true, "aria-describedby": "erro-login" } : {})} />
        </label>
        {erro && <Erro mensagem={erro} id="erro-login" />}
        <button type="submit" className="btn btn--primario" disabled={enviando} aria-busy={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="dica">O primeiro acesso do dia pode levar até um minuto.</p>
      </form>
    </main>
  );
}
