// API simulada: guarda os dados no navegador (localStorage) e segue o mesmo
// formato e as mesmas regras de negócio da API Flask (chamados, tarefas e
// relatórios).

import { ApiError } from "./client.js";

const CHAVE = "chamados-mock-v3";
const ATRASO_MS = 250;

const PRIORIDADES = ["baixa", "media", "alta", "urgente"];
const TRANSICOES = {
  aberto: ["em_andamento", "cancelado"],
  em_andamento: ["resolvido", "cancelado"],
  resolvido: ["fechado", "em_andamento"],
  fechado: [],
  cancelado: [],
};
const ORDEM_PRIORIDADE = { urgente: 1, alta: 2, media: 3, baixa: 4 };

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
    locais: [
      { id: 1, nome: "Bloco A", descricao: "Corredores, salas e banheiros do bloco A" },
      { id: 2, nome: "Bloco B", descricao: "Corredores, salas e banheiros do bloco B" },
      { id: 3, nome: "Auditório", descricao: "Auditório principal" },
      { id: 4, nome: "Cozinha", descricao: "Cozinha e refeitório" },
      { id: 5, nome: "Área externa", descricao: "Pátio, estacionamento e jardins" },
    ],
    usuarios: [
      { id: 1, nome: "Maria Souza", email: "maria@exemplo.com", tipo: "usuario" },
      { id: 2, nome: "Carlos Lima", email: "carlos@exemplo.com", tipo: "usuario" },
      { id: 3, nome: "João Pereira", email: "joao@exemplo.com", tipo: "tecnico" },
      { id: 4, nome: "Rita Alves", email: "rita@exemplo.com", tipo: "tecnico" },
      { id: 5, nome: "Ana Admin", email: "ana@exemplo.com", tipo: "admin" },
    ],
    chamados: [
      { id: 1, titulo: "Lâmpada do corredor queimada", descricao: "A lâmpada do corredor 2 do bloco A não acende desde ontem.", prioridade: "media", status: "em_andamento", usuario_id: 1, tecnico_id: 3, categoria_id: 1, local_id: 1, data_criacao: agoraMenosDias(2) },
      { id: 2, titulo: "Vazamento no banheiro", descricao: "Água escorrendo embaixo da pia do banheiro do bloco B.", prioridade: "urgente", status: "aberto", usuario_id: 2, tecnico_id: null, categoria_id: 2, local_id: 2, data_criacao: agoraMenosDias(2) },
      { id: 3, titulo: "Porta da sala 204 emperrada", descricao: "A porta não fecha direito e faz barulho.", prioridade: "baixa", status: "aberto", usuario_id: 1, tecnico_id: null, categoria_id: 4, local_id: 1, data_criacao: agoraMenosDias(3) },
      { id: 4, titulo: "Ar-condicionado sem gelar", descricao: "O ar do auditório liga, mas não esfria.", prioridade: "alta", status: "em_andamento", usuario_id: 2, tecnico_id: 4, categoria_id: 3, local_id: 3, data_criacao: agoraMenosDias(4) },
      { id: 5, titulo: "Torneira da cozinha pingando", descricao: "Pinga mesmo fechada.", prioridade: "baixa", status: "resolvido", usuario_id: 1, tecnico_id: 3, categoria_id: 2, local_id: 4, data_criacao: agoraMenosDias(8) },
      { id: 7, titulo: "Goteira na área externa", descricao: "Aberto por engano: era o mesmo problema do chamado 2.", prioridade: "media", status: "cancelado", usuario_id: 2, tecnico_id: null, categoria_id: 4, local_id: 5, data_criacao: agoraMenosDias(5) },
      { id: 6, titulo: "Interruptor solto", descricao: "O interruptor da recepção está saindo da parede.", prioridade: "media", status: "fechado", usuario_id: 2, tecnico_id: 3, categoria_id: 1, local_id: 2, data_criacao: agoraMenosDias(9) },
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
    historico: [
      { id: 1, chamado_id: 7, usuario_id: 2, status_anterior: null, status_novo: "aberto", motivo: null, data_criacao: agoraMenosDias(5) },
      { id: 2, chamado_id: 7, usuario_id: 3, status_anterior: "aberto", status_novo: "cancelado", motivo: "Mesmo problema do chamado 2.", data_criacao: agoraMenosDias(4) },
    ],
    proximo: { chamado: 8, comentario: 3, tarefa: 6, historico: 3 },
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
const chamadoCancelado = (chamadoId) => achar(banco.chamados, chamadoId)?.status === "cancelado";
const estaAtrasada = (t) => t.status !== "concluida" && t.prazo < hojeMaisDias(0) && !chamadoCancelado(t.chamado_id);

const comChamado = (t) => ({ ...t, chamado_status: achar(banco.chamados, t.chamado_id)?.status });

function registrarHistorico(chamadoId, usuarioId, anterior, novo, motivo = null) {
  banco.historico.push({
    id: banco.proximo.historico++,
    chamado_id: chamadoId,
    usuario_id: usuarioId ?? null,
    status_anterior: anterior,
    status_novo: novo,
    motivo,
    data_criacao: new Date().toISOString(),
  });
}

const ehAdmin = (solicitante) => solicitante?.tipo === "admin";
const SEM_PERMISSAO = "Voce nao tem permissao para esta operacao";

function validarCadastro(tabela, dados, maximo, idAtual = null) {
  const nome = dados.nome?.trim();
  if (!nome || nome.length > maximo) return `Campo obrigatorio: nome (ate ${maximo} caracteres)`;
  if (banco[tabela].some((x) => x.id !== idAtual && x.nome.toLowerCase() === nome.toLowerCase())) {
    return "Ja existe um item com este nome";
  }
  return null;
}

function cadastroCriar(tabela, dados, solicitante, maximo, rotulo) {
  if (!ehAdmin(solicitante)) return falhar(SEM_PERMISSAO, 403);
  const problema = validarCadastro(tabela, dados, maximo);
  if (problema) return falhar(problema.replace("item", rotulo), problema.startsWith("Ja") ? 409 : 400);
  const novo = {
    id: Math.max(0, ...banco[tabela].map((x) => x.id)) + 1,
    nome: dados.nome.trim(),
    descricao: dados.descricao?.trim() || null,
  };
  banco[tabela].push(novo);
  salvar();
  return esperar({ id: novo.id });
}

function cadastroEditar(tabela, id, dados, solicitante, maximo, rotulo) {
  if (!ehAdmin(solicitante)) return falhar(SEM_PERMISSAO, 403);
  const item = achar(banco[tabela], id);
  if (!item) return falhar(`${rotulo} nao encontrado`, 404);
  const problema = validarCadastro(tabela, dados, maximo, item.id);
  if (problema) return falhar(problema.replace("item", rotulo), problema.startsWith("Ja") ? 409 : 400);
  item.nome = dados.nome.trim();
  item.descricao = dados.descricao?.trim() || null;
  salvar();
  return esperar({ mensagem: "Atualizado com sucesso" });
}

function cadastroExcluir(tabela, campo, id, solicitante, rotulo) {
  if (!ehAdmin(solicitante)) return falhar(SEM_PERMISSAO, 403);
  const item = achar(banco[tabela], id);
  if (!item) return falhar(`${rotulo} nao encontrado`, 404);
  if (banco.chamados.some((c) => c[campo] === item.id)) {
    return falhar(`Este ${rotulo} ja tem chamados e nao pode ser excluido`, 409);
  }
  banco[tabela] = banco[tabela].filter((x) => x.id !== item.id);
  salvar();
  return esperar({ mensagem: "Excluido com sucesso" });
}

export const mockApi = {
  recursos: { login: false, tarefas: true },

  listChamados(filtros = {}) {
    const ordenar =
      filtros.ordenar === "prioridade"
        ? (a, b) => ORDEM_PRIORIDADE[a.prioridade] - ORDEM_PRIORIDADE[b.prioridade] || a.data_criacao.localeCompare(b.data_criacao)
        : (a, b) => b.data_criacao.localeCompare(a.data_criacao) || b.id - a.id;
    const lista = banco.chamados
      .filter(
        (c) =>
          (!filtros.status || c.status === filtros.status) &&
          (!filtros.prioridade || c.prioridade === filtros.prioridade) &&
          (!filtros.local_id || c.local_id === Number(filtros.local_id)) &&
          (!filtros.categoria_id || c.categoria_id === Number(filtros.categoria_id)),
      )
      .sort(ordenar)
      .map((c) => ({
        id: c.id,
        titulo: c.titulo,
        descricao: c.descricao,
        prioridade: c.prioridade,
        status: c.status,
        usuario_nome: nomeDe(banco.usuarios, c.usuario_id),
        categoria_nome: nomeDe(banco.categorias, c.categoria_id),
        data_criacao: c.data_criacao,
        local_id: c.local_id,
        local_nome: c.local_id ? nomeDe(banco.locais, c.local_id) : null,
        tecnico_id: c.tecnico_id,
        tecnico_nome: c.tecnico_id ? nomeDe(banco.usuarios, c.tecnico_id) : null,
      }));
    return esperar(lista);
  },

  getChamado(id) {
    const c = achar(banco.chamados, id);
    if (!c) return falhar("Chamado nao encontrado", 404);
    return esperar({ ...c, local_nome: c.local_id ? nomeDe(banco.locais, c.local_id) : null });
  },

  listLocais() {
    const lista = banco.locais
      .map((l) => ({ ...l, total_chamados: banco.chamados.filter((c) => c.local_id === l.id).length }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    return esperar(lista);
  },

  // Cadastros de locais e categorias: mesmas regras da API (só admin, nome único,
  // item com chamados não é excluído).
  createLocal: (dados, solicitante) => cadastroCriar("locais", dados, solicitante, 100, "local"),
  updateLocal: (id, dados, solicitante) => cadastroEditar("locais", id, dados, solicitante, 100, "local"),
  deleteLocal: (id, solicitante) => cadastroExcluir("locais", "local_id", id, solicitante, "local"),
  createCategoria: (dados, solicitante) => cadastroCriar("categorias", dados, solicitante, 80, "categoria"),
  updateCategoria: (id, dados, solicitante) =>
    cadastroEditar("categorias", id, dados, solicitante, 80, "categoria"),
  deleteCategoria: (id, solicitante) => cadastroExcluir("categorias", "categoria_id", id, solicitante, "categoria"),

  listHistorico(chamadoId) {
    const lista = banco.historico
      .filter((h) => h.chamado_id === Number(chamadoId))
      .map((h) => ({ ...h, usuario_nome: nomeDe(banco.usuarios, h.usuario_id) }));
    return esperar(lista);
  },

  createChamado(dados) {
    if (!dados.titulo?.trim()) return falhar("Campo obrigatorio: titulo", 400);
    if (!dados.descricao?.trim()) return falhar("Campo obrigatorio: descricao", 400);
    if (!dados.categoria_id) return falhar("Campo obrigatorio: categoria_id", 400);
    if (!dados.local_id) return falhar("Campo obrigatorio: local_id", 400);
    if (!achar(banco.locais, dados.local_id)) return falhar("Categoria ou local nao encontrado", 400);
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
      local_id: Number(dados.local_id),
      data_criacao: new Date().toISOString(),
    };
    banco.chamados.push(novo);
    registrarHistorico(novo.id, novo.usuario_id, null, "aberto");
    salvar();
    return esperar({ id: novo.id });
  },

  updateChamado(id, mudancas, solicitante) {
    const c = achar(banco.chamados, id);
    if (!c) return falhar("Chamado nao encontrado", 404);
    if (c.status === "cancelado") return falhar("Chamado cancelado nao pode ser alterado", 409);

    let tecnicoId = c.tecnico_id;
    if (mudancas.tecnico_id !== undefined && mudancas.tecnico_id !== c.tecnico_id) {
      if (c.status === "fechado") return falhar("Nao e possivel mudar o tecnico de um chamado fechado", 409);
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
      registrarHistorico(c.id, solicitante?.id, c.status, mudancas.status, mudancas.motivo || null);
      c.status = mudancas.status;
    }
    c.tecnico_id = tecnicoId;
    for (const campo of ["titulo", "descricao", "prioridade", "categoria_id", "local_id"]) {
      if (mudancas[campo] !== undefined) c[campo] = mudancas[campo];
    }
    salvar();
    return esperar(c);
  },

  // Exclusão lógica, como na API: o chamado fica, com status "cancelado".
  deleteChamado(id, motivo, solicitante) {
    const c = achar(banco.chamados, id);
    if (!c) return falhar("Chamado nao encontrado", 404);
    const equipe = solicitante?.tipo === "tecnico" || solicitante?.tipo === "admin";
    if (!equipe) {
      if (c.usuario_id !== solicitante?.id) return falhar("Voce so pode cancelar os seus chamados", 403);
      if (c.status !== "aberto") return falhar("So e possivel cancelar o seu chamado enquanto ele esta aberto", 409);
    }
    if (c.status === "cancelado") return falhar("Este chamado ja esta cancelado", 409);
    if (!TRANSICOES[c.status].includes("cancelado")) return falhar(`Chamado ${c.status} nao pode ser cancelado`, 409);
    registrarHistorico(c.id, solicitante?.id, c.status, "cancelado", motivo || null);
    c.status = "cancelado";
    salvar();
    return esperar(c);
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
    return esperar(
      banco.categorias.map((c) => ({
        ...c,
        total_chamados: banco.chamados.filter((x) => x.categoria_id === c.id).length,
      })),
    );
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
    return esperar(banco.tarefas.filter((t) => t.chamado_id === Number(chamadoId)).map(comChamado));
  },

  createTarefa(chamadoId, dados) {
    const c = achar(banco.chamados, chamadoId);
    if (!c) return falhar("Chamado nao encontrado", 404);
    if (c.status !== "aberto" && c.status !== "em_andamento") {
      return falhar("Nao e possivel criar tarefas em chamado resolvido, fechado ou cancelado", 409);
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
    return esperar(lista.map(comChamado));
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
    const abertas = (t) => t.status !== "concluida" && !chamadoCancelado(t.chamado_id);
    return esperar({
      chamados_por_status: contar(banco.chamados, "status"),
      chamados_por_prioridade: contar(banco.chamados, "prioridade"),
      chamados_por_categoria: Object.fromEntries(
        banco.categorias.map((cat) => [cat.nome, banco.chamados.filter((c) => c.categoria_id === cat.id).length]),
      ),
      tarefas_por_status: contar(banco.tarefas.filter((t) => !chamadoCancelado(t.chamado_id)), "status"),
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
    if (chamadoCancelado(t.chamado_id)) return falhar("Tarefa de chamado cancelado nao pode ser alterada", 409);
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
