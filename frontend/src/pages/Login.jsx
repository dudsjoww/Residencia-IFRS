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
      <form className="cartao login" onSubmit={enviar} noValidate>
        <span className="marca">
          <span className="marca__logo" aria-hidden="true" />
          Manutenção
        </span>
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
        <button type="submit" className="btn btn--primario" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="dica">Se a API estiver no plano gratuito, o primeiro acesso pode levar até um minuto.</p>
      </form>
    </main>
  );
}
