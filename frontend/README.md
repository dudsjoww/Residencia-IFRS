# Front-end – Sistema de Chamados de Manutenção

React 19 + Vite, com React Router. Conversa com a API Flask da pasta [`API_TESTE`](../API_TESTE/README.md).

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
| `/chamados` | Lista de chamados, com filtros por status, prioridade, categoria e busca |
| `/chamados/novo` | Abrir um chamado (título, categoria, descrição e prioridade) |
| `/chamados/:id` | Detalhe: mudar status, comentários, excluir e, no modo demonstração, tarefas |
| `/tarefas` | Tarefas do técnico (só no modo demonstração, até a API ter tarefas) |
| `/usuarios` | Cadastro de usuários e lista (**só administrador**; o link só aparece no menu para ele) |

Regras na tela: só técnicos e administradores mudam o status (`aberto → em_andamento → resolvido → fechado`, com opção de reabrir) e excluem chamados. Chamados com comentários não podem ser excluídos. Só o administrador cria usuários: a tela `/usuarios` mostra "Acesso restrito" para os demais perfis e a API também recusa (403).

## Estrutura

```text
src/
├── api/
│   ├── client.js     # chamadas à API Flask (token, erros, adaptação dos dados)
│   ├── mock.js       # API simulada (modo demonstração)
│   └── index.js      # escolhe qual das duas usar
├── components/       # Layout, selos de status e avisos
├── pages/            # Login e as telas (chamados, tarefas e usuários)
├── AppContext.jsx    # sessão, categorias, usuários e usuário atual
├── constants.js      # status, prioridades, regras e datas
└── hooks.js          # useAsync (carregamento de dados)
```

## Rotas da API usadas pelo front

| Método | Rota | Uso |
|---|---|---|
| POST | `/api/login` | Login |
| GET | `/api/tickets` | Lista (já vem com nome do solicitante e da categoria) |
| GET | `/api/tickets/<id>` | Detalhe |
| POST | `/api/tickets` | Abrir chamado |
| PUT | `/api/tickets/<id>` | Mudar status (o front reenvia os demais campos, porque a API exige todos) |
| DELETE | `/api/tickets/<id>` | Excluir |
| GET / POST | `/api/tickets/<id>/comments` | Comentários |
| GET | `/api/categories` | Categorias |
| GET / POST | `/api/users` | Listar nomes e cadastrar usuário (só admin; para os outros, o front mostra "Usuário nº X") |

Os erros da API (`{ "erro": "texto" }`) aparecem para o usuário. Um 401 com o token vencido encerra a sessão e volta para o login.

## O que depende da API evoluir

- **Tarefas:** a tela e as regras existem no modo demonstração; com a API real ficam ocultas até existirem rotas de tarefas.
- **Técnico do chamado:** a API ainda não grava quem assumiu (`tecnico_id`), então aparece "Ninguém assumiu ainda".
- **Nome do solicitante no detalhe:** a API devolve só o número; só o admin consegue ver os nomes.
