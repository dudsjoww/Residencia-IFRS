# API – Sistema de Chamados de Manutenção

API em **Flask** com banco **PostgreSQL** e login por **token JWT**.

## Rodar no seu computador

Pré-requisitos: Python 3.10 ou mais novo e um PostgreSQL (local ou no Neon).

1. Entre na pasta e crie o ambiente virtual:

   ```bash
   cd API_TESTE
   ```

   ```bash
   python -m venv .venv
   ```

   Ative o ambiente: no Windows `.venv\Scripts\activate`, no Linux ou Mac `source .venv/bin/activate`.

2. Instale as dependências:

   ```bash
   pip install -r requirements.txt
   ```

3. Copie `.env.example` para `.env` e preencha `DATABASE_URL`, `JWT_SECRET_KEY` e `FRONTEND_URL`.

4. Crie as tabelas: rode o conteúdo de `estrutura_postgres.sql` no banco (no Neon, pelo **SQL Editor** do painel; localmente, com `psql`):

   ```bash
   psql "$DATABASE_URL" -f estrutura_postgres.sql
   ```

5. Crie o primeiro administrador (a senha é pedida no terminal):

   ```bash
   python criar_admin.py --nome "Administrador" --email admin@exemplo.com
   ```

6. Ligue a API:

   ```bash
   python app.py
   ```

   Ela fica em `http://localhost:5000`. Teste com `http://localhost:5000/api/health`.

O `gunicorn` (usado no deploy) não funciona no Windows. No Windows, use `python app.py`.

## Como fazer login

`POST /api/login` com `{"email": "...", "senha": "..."}` devolve um `token`. Nas outras rotas, envie o cabeçalho:

```
Authorization: Bearer SEU_TOKEN
```

O token vale 2 horas.

## Rotas

| Método | Rota | Precisa de token | Descrição |
|---|---|---|---|
| GET | `/api/health` | Não | Verifica se a API está no ar |
| POST | `/api/login` | Não | Login: devolve o token |
| GET | `/api/tickets` | Sim | Lista os chamados |
| GET | `/api/tickets/<id>` | Sim | Busca um chamado |
| POST | `/api/tickets` | Sim | Cria um chamado (`titulo`, `descricao`, `usuario_id`, `categoria_id`, `prioridade` opcional) |
| PUT | `/api/tickets/<id>` | Sim | Edita um chamado (`titulo`, `descricao`, `prioridade`, `status`, `categoria_id`) |
| DELETE | `/api/tickets/<id>` | Sim | Exclui um chamado |
| GET / POST | `/api/tickets/<id>/comments` | Sim | Lista e cria comentários do chamado |
| GET | `/api/categories` | Sim | Lista as categorias |
| GET / POST | `/api/users` | Sim, de admin | Lista e cadastra usuários |

Valores aceitos: prioridade `baixa`, `media`, `alta`, `urgente`; status `aberto`, `em_andamento`, `resolvido`, `fechado`; tipo de usuário `usuario`, `tecnico`, `admin`.

## Deploy gratuito

1. **Banco (Neon):** crie o projeto, rode `estrutura_postgres.sql` no SQL Editor e copie a connection string.
2. **Admin:** no seu computador, com o `.env` apontando para o Neon, rode o `criar_admin.py` (passo 5 acima).
3. **API (Render):** crie um *Web Service* ligado a este repositório, com:
   - Root Directory: `API_TESTE`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `gunicorn app:app`
   - Variáveis de ambiente: `DATABASE_URL`, `JWT_SECRET_KEY` e `FRONTEND_URL` (com o endereço do front na Vercel).

No plano gratuito, a API dorme após uns 15 minutos sem uso e a primeira chamada pode levar até 1 minuto. Antes de uma apresentação, abra `/api/health` alguns minutos antes.
