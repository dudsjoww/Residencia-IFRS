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
  local_id: c.local_id,
  local_nome: c.local,
  tecnico_id: c.tecnico_id,
  tecnico_nome: c.tecnico,
});

const normalizarHistorico = (h) => ({
  id: h.id,
  status_anterior: h.status_anterior,
  status_novo: h.status_novo,
  motivo: h.motivo,
  usuario_nome: h.usuario,
  data_criacao: h.data_criacao,
});

// Monta "?a=1&b=2" ignorando os filtros vazios.
function consulta(filtros = {}) {
  const parametros = new URLSearchParams(
    Object.entries(filtros).filter(([, valor]) => valor !== undefined && valor !== null && valor !== ""),
  ).toString();
  return parametros ? `?${parametros}` : "";
}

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

  // Filtros feitos no servidor: status, prioridade, local_id, categoria_id e ordenar.
  listChamados: async (filtros = {}) => (await request(`/tickets${consulta(filtros)}`)).map(normalizarChamadoDaLista),
  getChamado: (id) => request(`/tickets/${id}`),
  createChamado: async (dados) => {
    const resposta = await request("/tickets", { method: "POST", body: dados });
    return { id: resposta.id };
  },
  // O PUT aceita só os campos que mudaram (status, tecnico_id, titulo...).
  updateChamado: async (id, mudancas) =>
    (await request(`/tickets/${id}`, { method: "PUT", body: mudancas })).chamado,
  // Exclusão lógica: a API marca o chamado como cancelado e guarda o motivo.
  deleteChamado: async (id, motivo) =>
    (await request(`/tickets/${id}`, { method: "DELETE", body: motivo ? { motivo } : undefined })).chamado,
  listHistorico: async (id) => (await request(`/tickets/${id}/history`)).map(normalizarHistorico),
  listLocais: () => request("/locations"),
  // Cadastros (só administrador): locais e categorias.
  createLocal: (dados) => request("/locations", { method: "POST", body: dados }),
  updateLocal: (id, dados) => request(`/locations/${id}`, { method: "PUT", body: dados }),
  deleteLocal: (id) => request(`/locations/${id}`, { method: "DELETE" }),
  createCategoria: (dados) => request("/categories", { method: "POST", body: dados }),
  updateCategoria: (id, dados) => request(`/categories/${id}`, { method: "PUT", body: dados }),
  deleteCategoria: (id) => request(`/categories/${id}`, { method: "DELETE" }),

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
  listTarefas: (filtros = {}) => request(`/tasks${consulta(filtros)}`),
  updateTarefa: async (id, dados) => (await request(`/tasks/${id}`, { method: "PUT", body: dados })).tarefa,
  deleteTarefa: (id) => request(`/tasks/${id}`, { method: "DELETE" }),

  // ---------- relatórios (só técnicos e administradores) ----------
  getRelatorio: () => request("/reports/summary"),
  listTarefasAtrasadas: () => request("/reports/overdue-tasks"),
};
