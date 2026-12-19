import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, configurarSessao, modoDemonstracao } from "./api/index.js";

const Contexto = createContext(null);
const CHAVE_SESSAO = "sessao";
const CHAVE_USUARIO_DEMO = "usuario-atual";

function lerJSON(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

function gravar(chave, valor) {
  try {
    if (valor == null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor));
  } catch {
    /* ignora */
  }
}

// Guarda o que várias telas precisam: categorias, usuários e quem está usando.
// Com a API real, "quem está usando" vem do login (token JWT). No modo
// demonstração não há login: o usuário é escolhido num seletor no topo.
export function AppProvider({ children }) {
  const [sessao, setSessao] = useState(() => {
    if (modoDemonstracao) return null;
    const salva = lerJSON(CHAVE_SESSAO);
    configurarSessao({ token: salva?.token });
    return salva;
  });
  const [usuarioDemoId, setUsuarioDemoId] = useState(() => Number(lerJSON(CHAVE_USUARIO_DEMO)) || null);
  const [categorias, setCategorias] = useState([]);
  const [locais, setLocais] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const sair = useCallback(() => {
    configurarSessao({ token: null });
    gravar(CHAVE_SESSAO, null);
    setSessao(null);
  }, []);

  // Se a API responder 401 (token vencido), a sessão é encerrada.
  useEffect(() => {
    configurarSessao({ token: sessao?.token, aoNaoAutorizado: sair });
  }, [sessao, sair]);

  const entrar = useCallback(async (email, senha) => {
    const resposta = await api.login(email, senha);
    const nova = { token: resposta.token, usuario: resposta.usuario };
    configurarSessao({ token: nova.token });
    gravar(CHAVE_SESSAO, nova);
    setSessao(nova);
  }, []);

  const logado = modoDemonstracao || Boolean(sessao?.token);
  // Na API real só o administrador lista todos os usuários; os demais
  // recebem só a equipe técnica (para nomes e para escolher responsáveis).
  const listaCompleta = modoDemonstracao || sessao?.usuario?.tipo === "admin";

  const carregar = useCallback(async () => {
    if (!logado) {
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErro(null);
    try {
      const [listaCategorias, listaLocais, listaUsuarios] = await Promise.all([
        api.listCategorias(),
        // Se a API ainda não tiver a rota de locais, o resto do sistema segue funcionando.
        api.listLocais().catch(() => []),
        (listaCompleta ? api.listUsuarios() : api.listTecnicos()).catch((e) =>
          e.status === 403 ? [] : Promise.reject(e),
        ),
      ]);
      setCategorias(listaCategorias);
      setLocais(listaLocais);
      setUsuarios(listaUsuarios);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, [logado, listaCompleta]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Atualiza só a lista de usuários, sem esconder a tela atual (usado após cadastrar).
  const atualizarUsuarios = useCallback(async () => {
    setUsuarios(await api.listUsuarios());
  }, []);

  // Atualiza locais e categorias sem esconder a tela atual (usado na tela de cadastros).
  const atualizarCadastros = useCallback(async () => {
    const [listaCategorias, listaLocais] = await Promise.all([api.listCategorias(), api.listLocais()]);
    setCategorias(listaCategorias);
    setLocais(listaLocais);
  }, []);

  const usuarioAtual = modoDemonstracao
    ? usuarios.find((u) => u.id === usuarioDemoId) ?? usuarios[0] ?? null
    : sessao?.usuario ?? null;

  const trocarUsuarioDemo = (id) => {
    setUsuarioDemoId(id);
    gravar(CHAVE_USUARIO_DEMO, String(id));
  };

  const valor = useMemo(
    () => ({
      recursos: api.recursos,
      logado,
      entrar,
      sair,
      categorias,
      locais,
      usuarios,
      tecnicos: usuarios.filter((u) => u.tipo === "tecnico" || u.tipo === "admin"),
      usuarioAtual,
      trocarUsuarioDemo,
      nomeCategoria: (id) => categorias.find((c) => c.id === id)?.nome ?? "—",
      nomeLocal: (id) => locais.find((l) => l.id === id)?.nome ?? "—",
      nomeUsuario: (id) => {
        if (id == null) return "—";
        const achado = usuarios.find((u) => u.id === id);
        if (achado) return achado.nome;
        if (usuarioAtual?.id === id) return usuarioAtual.nome;
        return `Usuário nº ${id}`;
      },
      carregando,
      erro,
      recarregar: carregar,
      atualizarUsuarios,
      atualizarCadastros,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logado, categorias, locais, usuarios, usuarioAtual, carregando, erro, carregar, entrar, sair, atualizarUsuarios, atualizarCadastros],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp() {
  return useContext(Contexto);
}
