// API simulada: guarda os dados no navegador (localStorage) e segue o mesmo
// formato e as mesmas regras de negócio da API Flask (chamados, tarefas e
// relatórios).

import { ApiError } from "./client.js";

const CHAVE = "chamados-mock-v2";
const ATRASO_MS = 250;

const PRIORIDADES = ["baixa", "media", "alta", "urgente"];
const TRANSICOES = {
  aberto: ["em_andamento"],
  em_andamento: ["resolvido"],
  resolvido: ["fechado", "em_andamento"],
  fechado: [],
};

function hojeMaisDias(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function agoraMenosDias(dias) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.toISOString();
}

function dadosIniciais() {
  return {
    categorias: [
      { id: 1, nome: "Elétrica", descricao: "Lâmpadas, tomadas e interruptores" },
      { id: 2, nome: "Hidráulica", descricao: "Vazamentos, torneiras e descargas" },
      { id: 3, nome: "Climatização", descricao: "Ar-condicionado e ventilação" },
      { id: 4, nome: "Estrutura", descricao: "Portas, janelas, paredes e pisos" },
      { id: 5, nome: "Outros", descricao: "Demais problemas" },
    ],
    usuarios: [
      { id: 1, nome: "Maria Souza", email: "maria@exemplo.com", tipo: "usuario" },
      { id: 2, nome: "Carlos Lima", email: "carlos@exemplo.com", tipo: "usuario" },
      { id: 3, nome: "João Pereira", email: "joao@exemplo.com", tipo: "tecnico" },
      { id: 4, nome: "Rita Alves", email: "rita@exemplo.com", tipo: "tecnico" },
      { id: 5, nome: "Ana Admin", email: "ana@exemplo.com", tipo: "admin" },
    ],
    chamados: [
      { id: 1, titulo: "Lâmpada do corredor queimada", descricao: "A lâmpada do corredor 2 do bloco A não acende desde ontem.", prioridade: "media", status: "em_andamento", usuario_id: 1, tecnico_id: 3, categoria_id: 1, data_criacao: agoraMenosDias(2) },
      { id: 2, titulo: "Vazamento no banheiro", descricao: "Água escorrendo embaixo da pia do banheiro do bloco B.", prioridade: "urgente", status: "aberto", usuario_id: 2, tecnico_id: null, categoria_id: 2, data_criacao: agoraMenosDias(2) },
      { id: 3, titulo: "Porta da sala 204 emperrada", descricao: "A porta não fecha direito e faz barulho.", prioridade: "baixa", status: "aberto", usuario_id: 1, tecnico_id: null, categoria_id: 4, data_criacao: agoraMenosDias(3) },
      { id: 4, titulo: "Ar-condicionado sem gelar", descricao: "O ar do auditório liga, mas não esfria.", prioridade: "alta", status: "em_andamento", usuario_id: 2, tecnico_id: 4, categoria_id: 3, data_criacao: agoraMenosDias(4) },
      { id: 5, titulo: "Torneira da cozinha pingando", descricao: "Pinga mesmo fechada.", prioridade: "baixa", status: "resolvido", usuario_id: 1, tecnico_id: 3, categoria_id: 2, data_criacao: agoraMenosDias(8) },
      { id: 6, titulo: "Interruptor solto", descricao: "O interruptor da recepção está saindo da parede.", prioridade: "media", status: "fechado", usuario_id: 2, tecnico_id: 3, categoria_id: 1, data_criacao: agoraMenosDias(9) },
    ],
    comentarios: [
      { id: 1, chamado_id: 1, usuario_id: 3, mensagem: "Já comprei a lâmpada, troco amanhã cedo.", data_criacao: agoraMenosDias(1) },
      { id: 2, chamado_id: 5, usuario_id: 3, mensagem: "Troquei o vedante. Pode confirmar se parou?", data_criacao: agoraMenosDias(6) },
    ],
    tarefas: [
      { id: 1, chamado_id: 1, descricao: "Comprar lâmpada LED", responsavel_id: 3, prazo: hojeMaisDias(-1), status: "concluida" },
      { id: 2, chamado_id: 1, descricao: "Trocar a lâmpada", responsavel_id: 3, prazo: hojeMaisDias(1), status: "em_andamento" },
      { id: 3, chamado_id: 1, descricao: "Testar o interruptor", responsavel_id: 3, prazo: hojeMaisDias(1), status: "pendente" },
      { id: 4, chamado_id: 4, descricao: "Verificar o gás do ar-condicionado", responsavel_id: 4, prazo: hojeMaisDias(-2), status: "pendente" },
      { id: 5, chamado_id: 4, descricao: "Limpar os filtros", responsavel_id: 4, prazo: hojeMaisDias(2), status: "pendente" },
    ],
    proximo: { chamado: 7, comentario: 3, tarefa: 6 },
  };
}

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return JSON.parse(bruto);
  } catch {
    /* sem armazenamento: usa dados em memória */
  }
  return dadosIniciais();
}

let banco = carregar();

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(banco));
  } catch {
    /* ignora */
  }
}

// Zera os dados de demonstração (botão no topo da página).
export function reiniciarDemonstracao() {
  banco = dadosIniciais();
  salvar();
}

const copia = (x) => JSON.parse(JSON.stringify(x));
const esperar = (valor) => new Promise((ok) => setTimeout(() => ok(copia(valor)), ATRASO_MS));
const falhar = (mensagem, status) =>
  new Promise((_, erro) => setTimeout(() => erro(new ApiError(mensagem, status)), ATRASO_MS));
const achar = (lista, id) => lista.find((x) => x.id === Number(id));
const nomeDe = (lista, id) => achar(lista, id)?.nome ?? "—";
const estaAtrasada = (t) => t.status !== "concluida" && t.prazo < hojeMaisDias(0);

export const mockApi = {
  recursos: { login: false, tarefas: true },

  listChamados() {
    const lista = [...banco.chamados]
      .sort((a, b) => b.id - a.id)
      .map((c) => ({
        id: c.id,
        titulo: c.titulo,
        descricao: c.descricao,
        prioridade: c.prioridade,
        status: c.status,
        usuario_nome: nomeDe(banco.usuarios, c.usuario_id),
        categoria_nome: nomeDe(banco.categorias, c.categoria_id),
        data_criacao: c.data_criacao,
      }));
    return esperar(lista);
  },

  getChamado(id) {
    const c = achar(banco.chamados, id);
    return c ? esperar(c) : falhar("Chamado nao encontrado", 404);
  },

  createChamado(dados) {
    if (!dados.titulo?.trim()) return falhar("Campo obrigatorio: titulo", 400);
    if (!dados.descricao?.trim()) return falhar("Campo obrigatorio: descricao", 400);
    if (!dados.categoria_id) return falhar("Campo obrigatorio: categoria_id", 400);
    if (!dados.usuario_id) return falhar("Campo obrigatorio: usuario_id", 400);
    const prioridade = dados.prioridade || "media";
    if (!PRIORIDADES.includes(prioridade)) return falhar("Prioridade invalida", 400);

    const novo = {
      id: banco.proximo.chamado++,
      titulo: dados.titulo.trim(),
      descricao: dados.descricao.trim(),
      prioridade,
      status: "aberto",
      usuario_id: Number(dados.usuario_id),
      tecnico_id: null,
      categoria_id: Number(dados.categoria_id),
      data_criacao: new Date().toISOString(),
    };
    banco.chamados.push(novo);
    salvar();
    return esperar({ id: novo.id });
  },

  updateChamado(id, mudancas) {
    const c = achar(banco.chamados, id);
    if (!c) return falhar("Chamado nao encontrado", 404);

    let tecnicoId = c.tecnico_id;
    if (mudancas.tecnico_id !== undefined && mudancas.tecnico_id !== c.tecnico_id) {
      if (c.status === "fechado") return falhar("Não é possível mudar o técnico de um chamado fechado.", 409);
      const tecnico = achar(banco.usuarios, mudancas.tecnico_id);
      if (!tecnico || (tecnico.tipo !== "tecnico" && tecnico.tipo !== "admin")) {
        return falhar("O técnico do chamado deve ser um técnico ou administrador.", 400);
      }
      tecnicoId = tecnico.id;
    }

    if (mudancas.status && mudancas.status !== c.status) {
      if (!(TRANSICOES[c.status] ?? []).includes(mudancas.status)) {
        return falhar(`Mudança de status não permitida: ${c.status} → ${mudancas.status}.`, 409);
      }
      if (mudancas.status === "resolvido") {
        const pendentes = banco.tarefas.filter((t) => t.chamado_id === c.id && t.status !== "concluida");
        if (pendentes.length > 0) {
          return falhar("Existem tarefas pendentes. Conclua todas antes de resolver o chamado.", 409);
        }
      }
      c.status = mudancas.status;
    }
    c.tecnico_id = tecnicoId;
    for (const campo of ["titulo", "descricao", "prioridade", "categoria_id"]) {
      if (mudancas[campo] !== undefined) c[campo] = mudancas[campo];
    }
    salvar();
    return esperar(c);
  },

  deleteChamado(id) {
    const c = achar(banco.chamados, id);
    if (!c) return falhar("Chamado nao encontrado", 404);
    if (banco.comentarios.some((x) => x.chamado_id === c.id)) {
      return falhar("Chamado com comentarios nao pode ser excluido", 409);
    }
    banco.chamados = banco.chamados.filter((x) => x.id !== c.id);
    banco.tarefas = banco.tarefas.filter((t) => t.chamado_id !== c.id);
    salvar();
    return esperar({ mensagem: "Chamado excluido com sucesso" });
  },

  listComentarios(chamadoId) {
    const lista = banco.comentarios
      .filter((x) => x.chamado_id === Number(chamadoId))
      .map((x) => {
        const autor = achar(banco.usuarios, x.usuario_id);
        return { id: x.id, mensagem: x.mensagem, usuario_nome: autor?.nome ?? "—", tipo_usuario: autor?.tipo, data_criacao: x.data_criacao };
      });
    return esperar(lista);
  },

  createComentario(chamadoId, dados) {
    if (!achar(banco.chamados, chamadoId)) return falhar("Chamado nao encontrado", 404);
    if (!dados.usuario_id || !dados.mensagem?.trim()) return falhar("usuario_id e mensagem sao obrigatorios", 400);
    const novo = {
      id: banco.proximo.comentario++,
      chamado_id: Number(chamadoId),
      usuario_id: Number(dados.usuario_id),
      mensagem: dados.mensagem.trim(),
      data_criacao: new Date().toISOString(),
    };
    banco.comentarios.push(novo);
    salvar();
    return esperar({ id: novo.id });
  },

  listCategorias() {
    return esperar(banco.categorias);
  },

  listUsuarios() {
    return esperar(banco.usuarios);
  },

  listTecnicos() {
    return esperar(banco.usuarios.filter((u) => u.tipo === "tecnico" || u.tipo === "admin"));
  },

  // Mesmas regras da API: só administrador cadastra, e-mail único, tipo válido.
  createUsuario(dados, solicitante) {
    if (solicitante?.tipo !== "admin") return falhar("Voce nao tem permissao para esta operacao", 403);
    for (const campo of ["nome", "email", "senha"]) {
      if (!dados[campo]?.trim()) return falhar(`Campo obrigatorio: ${campo}`, 400);
    }
    const tipo = dados.tipo || "usuario";
    if (!["usuario", "tecnico", "admin"].includes(tipo)) return falhar("Tipo de usuario invalido", 400);
    const email = dados.email.trim().toLowerCase();
    if (banco.usuarios.some((u) => u.email.toLowerCase() === email)) {
      return falhar("Nao foi possivel cadastrar usuario", 500);
    }
    const novo = { id: Math.max(0, ...banco.usuarios.map((u) => u.id)) + 1, nome: dados.nome.trim(), email, tipo };
    banco.usuarios.push(novo);
    salvar();
    return esperar({ mensagem: "Usuario cadastrado com sucesso", id: novo.id });
  },

  // ---------- tarefas ----------
  listTarefasDoChamado(chamadoId) {
    return esperar(banco.tarefas.filter((t) => t.chamado_id === Number(chamadoId)));
  },

  createTarefa(chamadoId, dados) {
    const c = achar(banco.chamados, chamadoId);
    if (!c) return falhar("Chamado nao encontrado", 404);
    if (c.status === "resolvido" || c.status === "fechado") {
      return falhar("Não é possível criar tarefas em chamado resolvido ou fechado.", 409);
    }
    if (!dados.descricao || dados.descricao.trim().length < 3) {
      return falhar("Descreva a tarefa (mínimo de 3 caracteres).", 400);
    }
    if (!dados.prazo) return falhar("Informe o prazo da tarefa.", 400);
    const nova = {
      id: banco.proximo.tarefa++,
      chamado_id: c.id,
      descricao: dados.descricao.trim(),
      responsavel_id: dados.responsavel_id ? Number(dados.responsavel_id) : c.tecnico_id,
      prazo: dados.prazo,
      status: "pendente",
    };
    banco.tarefas.push(nova);
    salvar();
    return esperar(nova);
  },

  listTarefas(filtros = {}) {
    let lista = banco.tarefas;
    if (filtros.responsavel_id) lista = lista.filter((t) => t.responsavel_id === Number(filtros.responsavel_id));
    if (filtros.chamado_id) lista = lista.filter((t) => t.chamado_id === Number(filtros.chamado_id));
    if (filtros.status) lista = lista.filter((t) => t.status === filtros.status);
    if (filtros.atrasadas) lista = lista.filter(estaAtrasada);
    return esperar(lista);
  },

  deleteTarefa(id) {
    if (!achar(banco.tarefas, id)) return falhar("Tarefa nao encontrada", 404);
    banco.tarefas = banco.tarefas.filter((t) => t.id !== Number(id));
    salvar();
    return esperar({ mensagem: "Tarefa excluida com sucesso" });
  },

  // ---------- relatórios (mesmo formato de /api/reports/summary) ----------
  getRelatorio() {
    const contar = (lista, campo) =>
      lista.reduce((acc, item) => ({ ...acc, [item[campo]]: (acc[item[campo]] ?? 0) + 1 }), {});
    const abertas = (t) => t.status !== "concluida";
    return esperar({
      chamados_por_status: contar(banco.chamados, "status"),
      chamados_por_prioridade: contar(banco.chamados, "prioridade"),
      chamados_por_categoria: Object.fromEntries(
        banco.categorias.map((cat) => [cat.nome, banco.chamados.filter((c) => c.categoria_id === cat.id).length]),
      ),
      tarefas_por_status: contar(banco.tarefas, "status"),
      carga_por_tecnico: banco.usuarios
        .filter((u) => u.tipo === "tecnico" || u.tipo === "admin")
        .map((u) => {
          const minhas = banco.tarefas.filter((t) => t.responsavel_id === u.id);
          return {
            id: u.id,
            nome: u.nome,
            chamados_em_andamento: banco.chamados.filter((c) => c.tecnico_id === u.id && c.status === "em_andamento").length,
            tarefas_abertas: minhas.filter(abertas).length,
            tarefas_atrasadas: minhas.filter(estaAtrasada).length,
          };
        }),
    });
  },

  listTarefasAtrasadas() {
    const lista = banco.tarefas
      .filter(estaAtrasada)
      .sort((a, b) => a.prazo.localeCompare(b.prazo))
      .map((t) => ({
        ...t,
        chamado_titulo: achar(banco.chamados, t.chamado_id)?.titulo ?? "—",
        responsavel_nome: t.responsavel_id ? nomeDe(banco.usuarios, t.responsavel_id) : null,
        atrasada: true,
      }));
    return esperar(lista);
  },

  updateTarefa(id, dados) {
    const t = achar(banco.tarefas, id);
    if (!t) return falhar("Tarefa não encontrada.", 404);
    if (dados.status && dados.status !== t.status) {
      const permitido =
        (t.status === "pendente" && dados.status === "em_andamento") ||
        (t.status === "em_andamento" && dados.status === "concluida");
      if (!permitido) return falhar(`Mudança de status não permitida: ${t.status} → ${dados.status}.`, 409);
      const responsavelId = dados.responsavel_id ?? t.responsavel_id;
      if (dados.status === "em_andamento" && !responsavelId) {
        return falhar("Defina um responsável antes de iniciar a tarefa.", 400);
      }
      t.status = dados.status;
    }
    if (dados.responsavel_id !== undefined) t.responsavel_id = dados.responsavel_id;
    salvar();
    return esperar(t);
  },
};
