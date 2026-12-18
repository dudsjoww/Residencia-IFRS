# Prumo – Sistema de Chamados de Manutenção

Sistema para abrir, acompanhar e resolver **chamados de manutenção**, com uma API back-end em Flask e banco PostgreSQL. Projeto da **Residência em TIC 47 – Conecta e Capacita** (Programa Bolsa Futuro Digital – BFD – Ciclo II – RS), desafio *Desenvolvimento de Aplicação Back-End para Gestão de Tarefas*.

> **Status:** publicado. API com login, chamados, comentários, tarefas, relatórios em SQL e regras de negócio validadas no servidor, coberta por 63 testes automatizados (pytest). O front usa essas rotas.
>
> **Site:** <https://residencia-virid.vercel.app> · **API:** <https://residencia-ifrs-hbur.onrender.com/api/health>

## O que o sistema faz

- Usuários fazem login e abrem chamados (título, local, categoria, descrição e prioridade).
- Técnicos e administradores mudam o status: `aberto → em_andamento → resolvido → fechado`. Chamados abertos ou em atendimento podem ser cancelados (exclusão lógica), e cada mudança fica no histórico do chamado.
- A lista filtra por status, prioridade, local e categoria e ordena por data ou por urgência.
- Todos podem comentar nos chamados.
- Administradores cadastram usuários, pela tela **Usuários** do front-end (só o perfil admin vê e acessa essa tela; a API também recusa os demais com 403).

## Stack

| Camada | Tecnologia | Hospedagem (plano gratuito) |
|---|---|---|
| Front-end | React 19 + Vite | **Vercel** |
| API | Python, Flask, flask-cors, gunicorn | **Render** (serviço web) |
| Login | JWT (PyJWT) e senhas com bcrypt | – |
| Banco de dados | PostgreSQL (acesso com psycopg2) | **Render** |
| Testes | pytest (automatizados) | – |
| Versionamento | Git e GitHub | GitHub |
| Gestão | Trello (Kanban) | – |

### Arquitetura

```mermaid
flowchart LR
    U[Navegador] --> F[Front-end React<br/>Vercel]
    F -- "HTTPS + JSON + token" --> A[API Flask<br/>Render]
    A -- SQL --> D[(PostgreSQL<br/>Render)]
```

## Estrutura do repositório

```text
.
├── backend/         # API Flask: app.py, db.py, estrutura_postgres.sql, criar_admin.py, iniciar/parar_banco.bat
├── frontend/        # front-end React + Vite (publicado na Vercel)
├── docs/            # briefing, relatório final, wireframes e diagramas
└── README.md
```

## Documentação

| Arquivo | Conteúdo |
|---|---|
| [`backend/README.md`](backend/README.md) | Como rodar a API, rotas e deploy no Render |
| [`frontend/README.md`](frontend/README.md) | Como rodar o front, modos de uso e rotas da API que ele usa |
| [`docs/Briefing - Sistema de Chamados de Manutencao.docx`](docs/Briefing%20-%20Sistema%20de%20Chamados%20de%20Manutencao.docx) | Descrição inicial da ideia e escopo do MVP |
| [`docs/Documentacao Tecnica - Sistema de Chamados.docx`](docs/Documentacao%20Tecnica%20-%20Sistema%20de%20Chamados.docx) | Documentação técnica: arquitetura, modelo de dados, rotas, front-end, execução, deploy e limitações |
| [`docs/Apresentacao - Sistema de Chamados.pptx`](docs/Apresentacao%20-%20Sistema%20de%20Chamados.pptx) | Apresentação do projeto |
| [`docs/Relatorio Final - Sistema de Chamados de Manutencao.docx`](docs/Relatorio%20Final%20-%20Sistema%20de%20Chamados%20de%20Manutencao.docx) | Relatório técnico, preenchido ao longo das sprints |
| [`docs/Wireframe UI - Sistema de Chamados.png`](docs/Wireframe%20UI%20-%20Sistema%20de%20Chamados.png) | Wireframes das telas |
| [`docs/Whiteboard UI - Sistema de Chamados.png`](docs/Whiteboard%20UI%20-%20Sistema%20de%20Chamados.png) | Esboço do fluxo entre as telas |
| [`docs/Diagrama de Casos de Uso - Sistema de Chamados.png`](docs/Diagrama%20de%20Casos%20de%20Uso%20-%20Sistema%20de%20Chamados.png) | Diagrama de casos de uso |
| [`docs/Diagrama ER - Sistema de Chamados.png`](docs/Diagrama%20ER%20-%20Sistema%20de%20Chamados.png) | Diagrama entidade-relacionamento do banco |

## Rotas da API

Todas começam com `/api`. Fora `/api/health` e `/api/login`, exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Verifica se a API está no ar |
| POST | `/api/login` | Login: devolve o token |
| GET / POST | `/api/tickets` | Listar e abrir chamados |
| GET / PUT / DELETE | `/api/tickets/<id>` | Consultar, editar e cancelar um chamado (DELETE é exclusão lógica) |
| GET | `/api/tickets/<id>/history` | Histórico de status do chamado |
| GET / POST | `/api/tickets/<id>/comments` | Comentários do chamado |
| GET / POST | `/api/tickets/<id>/tasks` | Tarefas do chamado |
| GET | `/api/tasks` | Tarefas, com filtros (responsável, status, atrasadas) |
| GET / PUT / DELETE | `/api/tasks/<id>` | Consultar, editar e excluir uma tarefa |
| GET | `/api/reports/summary` | Relatório em SQL: chamados por status, prioridade e categoria; carga dos técnicos |
| GET | `/api/reports/overdue-tasks` | Relatório de tarefas atrasadas |
| GET | `/api/categories` | Categorias |
| GET / POST | `/api/locations` | Locais (cadastro só administrador) |
| GET | `/api/users/technicians` | Equipe técnica |
| GET / POST | `/api/users` | Usuários (só administrador) |

Quem pode usar cada rota, as regras de negócio e como rodar os testes estão em [`backend/README.md`](backend/README.md).

## Como rodar o projeto

Há dois jeitos. O primeiro só precisa do Node e serve para ver as telas. O segundo liga tudo: banco, API e front.

### Jeito 1: só o front, com dados simulados (2 minutos)

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
cd frontend
```

```bash
npm install
```

```bash
npm run dev
```

Abra `http://localhost:5173`. Sem configurar nada, o front roda em **modo demonstração**: sem login, com chamados de exemplo, e o seletor **"Você é"** no topo troca entre solicitante, técnico e administrador.

### Jeito 2: completo (banco + API + front)

Precisa do Node.js, do [Python](https://www.python.org) 3.10 ou mais novo e do [PostgreSQL](https://www.postgresql.org/download/) instalados. Use **dois terminais**: um para a API e outro para o front.

**Banco: escolha uma das duas opções**

- **A) Banco local do projeto (sem senha, recomendado para desenvolver).** Os dados ficam em `backend\.pgdata` (fora do Git), na porta **9237**, e o banco aceita conexões só do seu computador. Não precisa da senha do usuário `postgres`. Na primeira vez, na raiz do projeto:

  ```bash
  "C:\Program Files\PostgreSQL\18\bin\initdb.exe" -D backend\.pgdata -U chamados_app --auth=trust -E UTF8 --locale=C
  ```

  ```bash
  backend\iniciar_banco.bat
  ```

  ```bash
  "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -h localhost -p 9237 -U chamados_app chamados
  ```

  ```bash
  "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -p 9237 -U chamados_app -d chamados -f backend\estrutura_postgres.sql
  ```

  No `backend\.env`, use `DATABASE_URL=postgresql://chamados_app@localhost:9237/chamados` e pule os passos 1 e 6 abaixo. Nos outros dias, basta `backend\iniciar_banco.bat` (ele **não** liga sozinho quando o computador reinicia); para desligar, `backend\parar_banco.bat`. No pgAdmin: host `localhost`, porta `9237`, usuário `chamados_app`, senha vazia.

- **B) PostgreSQL instalado no sistema.** Siga os passos 1, 5 e 6 abaixo, que pedem a senha do usuário `postgres`.

**Terminal 1: banco e API**

1. Crie o banco vazio (só na opção B; vai pedir a senha do usuário `postgres` que você definiu ao instalar o PostgreSQL):

   ```bash
   createdb -U postgres chamados
   ```

2. Entre na pasta da API e crie o ambiente virtual:

   ```bash
   cd backend
   ```

   ```bash
   python -m venv .venv
   ```

3. Ative o ambiente. No Windows (PowerShell ou CMD):

   ```bash
   .venv\Scripts\activate
   ```

   No Git Bash, Linux ou Mac, use `source .venv/Scripts/activate` ou `source .venv/bin/activate`.

4. Instale as dependências:

   ```bash
   pip install -r requirements.txt
   ```

5. Copie `backend/.env.example` para `backend/.env` e preencha:
   - `DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/chamados`
   - `JWT_SECRET_KEY` com um texto longo e aleatório (gere com `python -c "import secrets; print(secrets.token_hex(32))"`)
   - `FRONTEND_URL=http://localhost:5173`

6. Crie as tabelas (só na opção B):

   ```bash
   psql -U postgres -d chamados -f estrutura_postgres.sql
   ```

7. Crie o primeiro usuário administrador (a senha é pedida no terminal):

   ```bash
   python criar_admin.py --nome "Administrador" --email admin@exemplo.com
   ```

8. Ligue a API:

   ```bash
   python app.py
   ```

   Confira em `http://localhost:5000/api/health`. Deixe este terminal aberto.

**Terminal 2: front**

1. Copie `frontend/.env.example` para `frontend/.env` e preencha `VITE_API_URL=http://localhost:5000`.
2. Rode:

   ```bash
   cd frontend
   ```

   ```bash
   npm install
   ```

   ```bash
   npm run dev
   ```

3. Abra `http://localhost:5173` e entre com o e-mail e a senha do administrador. Para criar técnicos e solicitantes, use a tela **Usuários** (menu do topo, só aparece para o administrador). Também dá para usar `POST /api/users` (veja [`backend/README.md`](backend/README.md)).

**Se algo der errado:**

| Problema | Causa provável |
|---|---|
| `createdb` ou `psql` "não é reconhecido" | A pasta `bin` do PostgreSQL não está no PATH. Use o caminho completo, por exemplo `"C:\Program Files\PostgreSQL\18\bin\psql.exe"` |
| API mostra erro de conexão recusada na porta 9237 | O banco local está desligado. Rode `backend\iniciar_banco.bat` |
| Login dá "Não foi possível falar com a API" | A API não está ligada no terminal 1, ou `VITE_API_URL` está errado. Depois de mudar o `.env` do front, pare e rode `npm run dev` de novo |
| Login dá "Email ou senha incorretos" | O admin não foi criado (passo 7) ou a senha está errada |
| Erro de CORS no console do navegador | `FRONTEND_URL` da API não tem `http://localhost:5173` |
| `gunicorn` não funciona | Ele não roda no Windows. Localmente, use `python app.py`; o gunicorn é só para o deploy |

### Variáveis de ambiente

| Variável | Onde | Para quê |
|---|---|---|
| `DATABASE_URL` | API | String de conexão do PostgreSQL (no Render: a *Internal Database URL* para a API; a *External* para acessar do seu computador) |
| `JWT_SECRET_KEY` | API | Chave que assina os tokens de login (texto longo e aleatório) |
| `FRONTEND_URL` | API | Endereços do front liberados no CORS, separados por vírgula |
| `VITE_API_URL` | Front | Endereço da API. Vazio = modo demonstração |

Não versione arquivos `.env` nem senhas.

## Deploy (tudo gratuito)

Ordem recomendada: **banco → API → front**.

1. **Banco (Render):** crie um *PostgreSQL*, rode `backend/estrutura_postgres.sql` nele (pelo DBeaver, pgAdmin ou `psql`, com a *External Database URL*) e crie o primeiro admin com `backend/criar_admin.py`. Ao atualizar o sistema, rode o SQL de novo **antes** de publicar a API: ele não apaga nada.
2. **API (Render):** *Web Service* com Root Directory `backend`, Build `pip install -r requirements.txt`, Start `gunicorn app:app` e as variáveis `DATABASE_URL`, `JWT_SECRET_KEY` e `FRONTEND_URL`.
3. **Front (Vercel):** importe o repositório com Root Directory `frontend` e cadastre `VITE_API_URL` com o endereço da API no Render.
4. **CORS:** coloque o endereço do front na Vercel em `FRONTEND_URL` na API.

Cuidados com os planos gratuitos:

- A API no Render dorme após cerca de 15 minutos sem uso e a primeira chamada pode levar até 1 minuto. Abra `/api/health` alguns minutos antes de uma apresentação.
- Os limites dos planos mudam com frequência. Confira as páginas oficiais da Vercel e do Render (o PostgreSQL gratuito do Render tem prazo de validade: veja a data na página do banco).

## Cronograma

Residência de 22/09/2026 a 22/12/2026. Apresentação do projeto em 07/12/2026.

## Equipe

- Eduardo O Mendes
- Stivi Barboza

Orientador: Prof. Dr. Gabriel Silveira Ramos.
