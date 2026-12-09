// Cliente da API real (Flask, pasta API_TESTE). Todas as rotas ficam em /api.

const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Token de login e o que fazer quando ele expira (configurado pelo AppContext).
let sessao = { token: null, aoNaoAutorizado: null };

export function configurarSessao({ token, aoNaoAutorizado }) {
  sessao = { token: token ?? null, aoNaoAutorizado: aoNaoAutorizado ?? sessao.aoNaoAutorizado };
}

// A API Flask devolve { "erro": "texto" }.
function mensagemDeErro(corpo) {
  if (!corpo) return null;
  const detalhe = corpo.erro ?? corpo.detail ?? corpo.message;
  if (typeof detalhe === "string") return detalhe;
  if (Array.isArray(detalhe)) return detalhe.map((e) => e.msg).join("; ");
  return null;
}

async function request(path, { method = "GET", body, publico = false } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (!publico && sessao.token) headers.Authorization = `Bearer ${sessao.token}`;

  let resposta;
  try {
    resposta = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Não foi possível falar com a API. Se ela está no plano gratuito, pode estar acordando: tente de novo em instantes.",
    );
  }

  const corpo = await resposta.json().catch(() => null);

  if (resposta.status === 401 && !publico) {
    sessao.aoNaoAutorizado?.();
    throw new ApiError("Sua sessão expirou. Entre de novo.", 401);
  }
  if (!resposta.ok) {
    throw new ApiError(mensagemDeErro(corpo) || `Erro ${resposta.status} na API.`, resposta.status);
  }
  return corpo;
}

// A lista de chamados traz os nomes de usuário e categoria; o detalhe traz os ids.
const normalizarChamadoDaLista = (c) => ({
  id: c.id,
  titulo: c.titulo,
  descricao: c.descricao,
  prioridade: c.prioridade,
  status: c.status,
  usuario_nome: c.usuario,
  categoria_nome: c.categoria,
  data_criacao: c.data_criacao,
});

const normalizarComentario = (c) => ({
  id: c.id,
  mensagem: c.mensagem,
  usuario_nome: c.usuario,
  tipo_usuario: c.tipo_usuario,
  data_criacao: c.data_criacao,
});

export const realApi = {
  // O que esta API já oferece. Tarefas ainda não existem no back-end.
  recursos: { login: true, tarefas: false },

  login: (email, senha) => request("/login", { method: "POST", body: { email, senha }, publico: true }),

  listChamados: async () => (await request("/tickets")).map(normalizarChamadoDaLista),
  getChamado: (id) => request(`/tickets/${id}`),
  createChamado: async (dados) => {
    const resposta = await request("/tickets", { method: "POST", body: dados });
    return { id: resposta.id };
  },
  // O PUT da API exige todos os campos: busca o chamado e envia junto com as mudanças.
  updateChamado: async (id, mudancas) => {
    const atual = await request(`/tickets/${id}`);
    await request(`/tickets/${id}`, {
      method: "PUT",
      body: {
        titulo: atual.titulo,
        descricao: atual.descricao,
        prioridade: atual.prioridade,
        status: atual.status,
        categoria_id: atual.categoria_id,
        ...mudancas,
      },
    });
    return request(`/tickets/${id}`);
  },
  deleteChamado: (id) => request(`/tickets/${id}`, { method: "DELETE" }),

  listComentarios: async (id) => (await request(`/tickets/${id}/comments`)).map(normalizarComentario),
  createComentario: (id, dados) => request(`/tickets/${id}/comments`, { method: "POST", body: dados }),

  listCategorias: () => request("/categories"),
  listUsuarios: () => request("/users"),
  // Só administradores: a API devolve 403 para os demais perfis.
  createUsuario: (dados) => request("/users", { method: "POST", body: dados }),
};
