import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Cadastros from "./pages/Cadastros.jsx";
import ChamadoDetalhe from "./pages/ChamadoDetalhe.jsx";
import ChamadoNovo from "./pages/ChamadoNovo.jsx";
import ChamadosList from "./pages/ChamadosList.jsx";
import Login from "./pages/Login.jsx";
import MinhasTarefas from "./pages/MinhasTarefas.jsx";
import Relatorios from "./pages/Relatorios.jsx";
import Usuarios from "./pages/Usuarios.jsx";

function NaoEncontrado() {
  return (
    <section className="nao-encontrado">
      <img className="nao-encontrado__simbolo" src="/prumo-simbolo.svg" alt="" width="64" height="64" />
      <h1>Página fora de prumo</h1>
      <p>Esse endereço não existe.</p>
      <Link to="/chamados" className="btn btn--primario">
        Voltar para os chamados
      </Link>
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/chamados" replace />} />
        <Route path="chamados" element={<ChamadosList />} />
        <Route path="chamados/novo" element={<ChamadoNovo />} />
        <Route path="chamados/:id" element={<ChamadoDetalhe />} />
        <Route path="tarefas" element={<MinhasTarefas />} />
        <Route path="relatorios" element={<Relatorios />} />
        <Route path="cadastros" element={<Cadastros />} />
        <Route path="usuarios" element={<Usuarios />} />
        <Route path="*" element={<NaoEncontrado />} />
      </Route>
    </Routes>
  );
}
