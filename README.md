# Sistema de Chamados de Manutenção

Sistema para abrir, acompanhar e resolver **chamados de manutenção**, com uma API back-end em Flask e banco PostgreSQL. Projeto da **Residência em TIC 47 – Conecta e Capacita** (Programa Bolsa Futuro Digital – BFD – Ciclo II – RS), desafio *Desenvolvimento de Aplicação Back-End para Gestão de Tarefas*.

> **Status:** em desenvolvimento. A API (com login e banco) e o front já conversam entre si. Tarefas, relatórios em SQL e testes automatizados ainda estão por vir.

## O que o sistema faz

- Usuários fazem login e abrem chamados (título, categoria, descrição e prioridade).
- Técnicos e administradores mudam o status: `aberto → em_andamento → resolvido → fechado`.
- Todos podem comentar nos chamados.
- Administradores cadastram usuários.

## Stack

| Camada | Tecnologia | Hospedagem (plano gratuito) |
|---|---|---|
| Front-end | React 19 + Vite | **Vercel** |
| API | Python, Flask, flask-cors, gunicorn | **Render** (serviço web) |
| Login | JWT (PyJWT) e senhas com bcrypt | – |
| Banco de dados | PostgreSQL (acesso com psycopg2) | **Neon** |
| Testes | Postman (manuais) | – |
| Versionamento | Git e GitHub | GitHub |
| Gestão | Trello (Kanban) | – |

### Arquitetura

```mermaid
flowchart LR
    U[Navegador] --> F[Front-end React<br/>Vercel]
    F -- "HTTPS + JSON + token" --> A[API Flask<br/>Render]
    A -- SQL --> D[(PostgreSQL<br/>Neon)]
```

## Estrutura do repositório

```text
.
├── API_TESTE/       # API Flask: app.py, db.py, estrutura_postgres.sql, criar_admin.py
├── frontend/        # front-end React + Vite (publicado na Vercel)
├── docs/            # briefing, relatório final, wireframes e diagramas
└── README.md
```

## Documentação

| Arquivo | Conteúdo |
|---|---|
| [`API_TESTE/README.md`](API_TESTE/README.md) | Como rodar a API, rotas e deploy no Neon e no Render |
| [`frontend/README.md`](frontend/README.md) | Como rodar o front, modos de uso e rotas da API que ele usa |
| [`docs/Briefing - Sistema de Chamados de Manutencao.docx`](docs/Briefing%20-%20Sistema%20de%20Chamados%20de%20Manutencao.docx) | Descrição inicial da ideia e escopo do MVP |
| [`docs/Relatorio Final - Sistema de Chamados de Manutencao.docx`](docs/Relatorio%20Final%20-%20Sistema%20de%20Chamados%20de%20Manutencao.docx) | Relatório técnico, preenchido ao longo das sprints |
| [`docs/Wireframe UI - Sistema de Chamados.png`](docs/Wireframe%20UI%20-%20Sistema%20de%20Chamados.png) | Wireframes das telas |
| [`docs/Whiteboard UI - Sistema de Chamados.png`](docs/Whiteboard%20UI%20-%20Sistema%20de%20Chamados.png) | Esboço do fluxo entre as telas |
| [`docs/Diagrama de Casos de Uso - Sistema de Chamados.png`](docs/Diagrama%20de%20Casos%20de%20Uso%20-%20Sistema%20de%20Chamados.png) | Diagrama de casos de uso |

## Rotas da API

Todas começam com `/api`. Fora `/api/health` e `/api/login`, exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Verifica se a API está no ar |
| POST | `/api/login` | Login: devolve o token |
| GET / POST | `/api/tickets` | Listar e abrir chamados |
| GET / PUT / DELETE | `/api/tickets/<id>` | Consultar, editar e excluir um chamado |
| GET / POST | `/api/tickets/<id>/comments` | Comentários do chamado |
| GET | `/api/categories` | Categorias |
| GET / POST | `/api/users` | Usuários (só administrador) |

Previstas para a entrega final: rotas de **tarefas** e de **relatórios em SQL** (por exemplo, chamados por status).

## Como executar localmente

1. **API:** siga o passo a passo de [`API_TESTE/README.md`](API_TESTE/README.md). Ela fica em `http://localhost:5000`.
2. **Front:**

   ```bash
   cd frontend
   ```

   ```bash
   npm install
   ```

   ```bash
   npm run dev
   ```

   Abra `http://localhost:5173`. Sem configurar nada, o front roda em **modo demonstração** (dados simulados, sem login). Para usar a API, copie `frontend/.env.example` para `frontend/.env` e preencha `VITE_API_URL=http://localhost:5000`.

### Variáveis de ambiente

| Variável | Onde | Para quê |
|---|---|---|
| `DATABASE_URL` | API | String de conexão do PostgreSQL (no Neon, já com `sslmode=require`) |
| `JWT_SECRET_KEY` | API | Chave que assina os tokens de login (texto longo e aleatório) |
| `FRONTEND_URL` | API | Endereços do front liberados no CORS, separados por vírgula |
| `VITE_API_URL` | Front | Endereço da API. Vazio = modo demonstração |

Não versione arquivos `.env` nem senhas.

## Deploy (tudo gratuito)

Ordem recomendada: **banco → API → front**.

1. **Banco (Neon):** crie o projeto, rode `API_TESTE/estrutura_postgres.sql` no SQL Editor e crie o primeiro admin com `API_TESTE/criar_admin.py`.
2. **API (Render):** *Web Service* com Root Directory `API_TESTE`, Build `pip install -r requirements.txt`, Start `gunicorn app:app` e as variáveis `DATABASE_URL`, `JWT_SECRET_KEY` e `FRONTEND_URL`.
3. **Front (Vercel):** importe o repositório com Root Directory `frontend` e cadastre `VITE_API_URL` com o endereço da API no Render.
4. **CORS:** coloque o endereço do front na Vercel em `FRONTEND_URL` na API.

Cuidados com os planos gratuitos:

- A API no Render dorme após cerca de 15 minutos sem uso e a primeira chamada pode levar até 1 minuto. Abra `/api/health` alguns minutos antes de uma apresentação.
- Os limites dos planos mudam com frequência. Confira as páginas oficiais da Vercel, do Render e do Neon.

## Cronograma

Residência de 22/09/2026 a 22/12/2026. Apresentação do projeto em 07/12/2026.

## Equipe

- [Nome do residente 1]
- [Nome do residente 2]

Orientador: Prof. Dr. Gabriel Silveira Ramos.
