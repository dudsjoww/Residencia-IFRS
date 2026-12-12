// Valores iguais aos aceitos pela API Flask (backend/estrutura_postgres.sql).
export const STATUS_CHAMADO = {
  aberto: "Aberto",
  em_andamento: "Em andamento",
  resolvido: "Resolvido",
  fechado: "Fechado",
};

export const STATUS_TAREFA = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
};

export const PRIORIDADES = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  urgente: "Urgente",
};

export const TIPO_USUARIO = {
  usuario: "solicitante",
  tecnico: "técnico",
  admin: "administrador",
};

// Próximos passos permitidos para cada status do chamado.
export const PROXIMOS_STATUS = {
  aberto: [{ para: "em_andamento", rotulo: "Iniciar atendimento", primario: true }],
  em_andamento: [{ para: "resolvido", rotulo: "Marcar como resolvido", primario: true }],
  resolvido: [
    { para: "fechado", rotulo: "Finalizar chamado", primario: true },
    { para: "em_andamento", rotulo: "Reabrir atendimento" },
  ],
  fechado: [],
};

// Técnicos e administradores podem mudar o status e excluir chamados.
export function podeAtender(usuario) {
  return usuario?.tipo === "tecnico" || usuario?.tipo === "admin";
}

// Data de hoje no formato AAAA-MM-DD, no fuso do navegador.
export function hojeISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Aceita "AAAA-MM-DD", data ISO ou o formato que o Flask devolve
// ("Wed, 02 Dec 2026 14:42:26 GMT") e devolve "dd/mm/aaaa".
export function formatarData(valor) {
  if (!valor) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [a, m, d] = valor.split("-");
    return `${d}/${m}/${a}`;
  }
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleDateString("pt-BR");
}

export function tarefaAtrasada(tarefa) {
  return tarefa.status !== "concluida" && tarefa.prazo < hojeISO();
}
