# Front-end – Sistema de Chamados de Manutenção

React 19 + Vite, com React Router. Conversa com a API Flask da pasta [`backend`](../backend/README.md).

## Como rodar

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

## Dois modos

| Modo | Quando | Login | Dados |
|---|---|---|---|
| **Demonstração** | `VITE_API_URL` vazio (ou `VITE_USE_MOCK=true`) | Não: o seletor **"Você é"** no topo escolhe o usuário | Simulados no navegador (`localStorage`), com as mesmas regras. O botão **Reiniciar dados** restaura os exemplos |
| **API real** | `VITE_API_URL` preenchido | Sim: tela de login, token JWT enviado em cada chamada | PostgreSQL, pela API Flask |

Para usar a API real, copie `.env.example` para `.env` e preencha `VITE_API_URL` (por exemplo `http://localhost:5000`). A API precisa liberar o endereço do front na variável `FRONTEND_URL` (CORS).

## Telas

| Rota | Tela |
|---|---|
| `/login` | Login (só no modo API real) |
| `/chamados` | Lista de chamados, com filtros por status, prioridade, local e categoria, ordem (data ou urgência) e busca |
| `/chamados/novo` | Abrir um chamado (título, local, categoria, descrição e prioridade) |
| `/chamados/:id` | Detalhe: mudar status, trocar o técnico, cancelar com motivo, comentários, histórico e tarefas |
| `/tarefas` | Tarefas do técnico logado, por situação (pendentes, em andamento, atrasadas, concluídas). Só equipe técnica |
| `/relatorios` | Relatórios: chamados por status, categoria e prioridade, carga dos técnicos e tarefas atrasadas. Só equipe técnica |
| `/usuarios` | Cadastro de usuários e lista (**só administrador**; o link só aparece no menu para ele) |

Regras na tela: só técnicos e administradores mudam o status (`aberto → em_andamento → resolvido → fechado`, com opção de reabrir), trocam o técnico e criam ou movimentam tarefas. Excluir é cancelar: a equipe cancela chamados abertos ou em andamento, e o solicitante só o próprio chamado aberto; o registro e o histórico ficam. O chamado só resolve com todas as tarefas concluídas. Só o administrador cria usuários. A tela apenas esconde o que o perfil não pode fazer: quem garante as regras é a API, que responde 403 ou 409.

## Estrutura

```text
src/
├── api/
│   ├── client.js     # chamadas à API Flask (token, erros, adaptação dos dados)
│   ├── mock.js       # API simulada (modo demonstração), com as mesmas regras
│   └── index.js      # escolhe qual das duas usar
├── components/       # Layout, selos de status e avisos
├── pages/            # Login e as telas (chamados, tarefas, relatórios e usuários)
├── AppContext.jsx    # sessão, categorias, usuários e usuário atual
├── constants.js      # status, prioridades, regras e datas
└── hooks.js          # useAsync (carregamento de dados)
```

## Rotas da API usadas pelo front

| Método | Rota | Uso |
|---|---|---|
| POST | `/api/login` | Login |
| GET | `/api/tickets` | Lista com filtros e ordem (já vem com os nomes de solicitante, categoria, local e técnico) |
| GET | `/api/tickets/<id>` | Detalhe (com nomes do solicitante, do técnico, da categoria e do local) |
| POST | `/api/tickets` | Abrir chamado |
| PUT | `/api/tickets/<id>` | Mudar status ou técnico (envia só o campo que muda) |
| DELETE | `/api/tickets/<id>` | Cancelar (exclusão lógica), com motivo |
| GET | `/api/tickets/<id>/history` | Histórico de status |
| GET / POST | `/api/tickets/<id>/comments` | Comentários |
| GET / POST | `/api/tickets/<id>/tasks` | Tarefas do chamado |
| GET | `/api/tasks?responsavel_id=` | Minhas tarefas |
| PUT | `/api/tasks/<id>` | Iniciar e concluir tarefa |
| GET | `/api/reports/summary` e `/api/reports/overdue-tasks` | Tela de relatórios |
| GET | `/api/categories` e `/api/locations` | Categorias e locais |
| GET | `/api/users/technicians` | Nomes da equipe técnica (para perfis que não são admin) |
| GET / POST | `/api/users` | Listar e cadastrar usuários (só admin) |

Os erros da API (`{ "erro": "texto" }`) aparecem para o usuário. Um 401 com o token vencido encerra a sessão e volta para o login.

## Modo demonstração

Sem `VITE_API_URL` (ou com `VITE_USE_MOCK=true`), o front usa `mock.js`: os dados ficam no navegador e as regras são as mesmas da API, inclusive tarefas e relatórios. Serve para apresentar sem depender da API no ar.
