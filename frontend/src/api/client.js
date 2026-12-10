// Cliente da API real (Flask, pasta backend). Todas as rotas ficam em /api.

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
  // O que esta API oferece.
  recursos: { login: true, tarefas: true },

  login: (email, senha) => request("/login", { method: "POST", body: { email, senha }, publico: true }),

  listChamados: async () => (await request("/tickets")).map(normalizarChamadoDaLista),
  getChamado: (id) => request(`/tickets/${id}`),
  createChamado: async (dados) => {
    const resposta = await request("/tickets", { method: "POST", body: dados });
    return { id: resposta.id };
  },
  // O PUT aceita só os campos que mudaram. O técnico que assume e o
  // solicitante vêm do token, então tecnico_id e usuario_id não são enviados.
  updateChamado: async (id, mudancas) => {
    const { tecnico_id: _tecnico, usuario_id: _usuario, ...campos } = mudancas;
    const resposta = await request(`/tickets/${id}`, { method: "PUT", body: campos });
    return resposta.chamado;
  },
  deleteChamado: (id) => request(`/tickets/${id}`, { method: "DELETE" }),

  listComentarios: async (id) => (await request(`/tickets/${id}/comments`)).map(normalizarComentario),
  createComentario: (id, dados) => request(`/tickets/${id}/comments`, { method: "POST", body: dados }),

  listCategorias: () => request("/categories"),
  // Lista completa: só administrador (os demais recebem 403).
  listUsuarios: () => request("/users"),
  // Equipe técnica (id, nome e tipo): qualquer usuário logado.
  listTecnicos: () => request("/users/technicians"),
  // Só administradores: a API devolve 403 para os demais perfis.
  createUsuario: (dados) => request("/users", { method: "POST", body: dados }),

  // ---------- tarefas ----------
  listTarefasDoChamado: (chamadoId) => request(`/tickets/${chamadoId}/tasks`),
  createTarefa: async (chamadoId, dados) =>
    (await request(`/tickets/${chamadoId}/tasks`, { method: "POST", body: dados })).tarefa,
  // Filtros: responsavel_id, chamado_id, status e atrasadas (true).
  listTarefas: (filtros = {}) => {
    const parametros = new URLSearchParams(
      Object.entries(filtros).filter(([, valor]) => valor !== undefined && valor !== null && valor !== ""),
    ).toString();
    return request(`/tasks${parametros ? `?${parametros}` : ""}`);
  },
  updateTarefa: async (id, dados) => (await request(`/tasks/${id}`, { method: "PUT", body: dados })).tarefa,
  deleteTarefa: (id) => request(`/tasks/${id}`, { method: "DELETE" }),

  // ---------- relatórios (só técnicos e administradores) ----------
  getRelatorio: () => request("/reports/summary"),
  listTarefasAtrasadas: () => request("/reports/overdue-tasks"),
};
