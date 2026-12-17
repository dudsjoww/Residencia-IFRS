# API – Sistema de Chamados de Manutenção

API em **Flask** com banco **PostgreSQL** e login por **token JWT**.

## Rodar no seu computador

Pré-requisitos: Python 3.10 ou mais novo e um PostgreSQL (local ou no Render).

1. Entre na pasta e crie o ambiente virtual:

   ```bash
   cd backend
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

4. Crie as tabelas: rode o conteúdo de `estrutura_postgres.sql` no banco (no Render, pelo DBeaver ou pgAdmin com a *External Database URL*; localmente, com `psql`):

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

Todas, menos `health` e `login`, precisam do token. "Equipe técnica" = usuários do tipo `tecnico` ou `admin`.

| Método | Rota | Quem pode | Descrição |
|---|---|---|---|
| GET | `/api/health` | Qualquer um | Verifica se a API está no ar |
| POST | `/api/login` | Qualquer um | Login: devolve o token |
| GET | `/api/tickets` | Logado | Lista os chamados, com solicitante, categoria, local e técnico. Filtros: `?status=`, `?prioridade=`, `?local_id=`, `?categoria_id=`. Ordem: `?ordenar=data` (padrão, mais recentes) ou `?ordenar=prioridade` (mais urgentes primeiro) |
| GET | `/api/tickets/<id>` | Logado | Detalhe do chamado, com nomes do solicitante, do técnico, da categoria e do local |
| POST | `/api/tickets` | Logado | Abre um chamado: `titulo`, `descricao`, `categoria_id`, `local_id` e `prioridade` (opcional). O solicitante é quem está logado |
| PUT | `/api/tickets/<id>` | Logado (veja as regras) | Envie só os campos que mudam: `titulo`, `descricao`, `prioridade`, `status`, `categoria_id`, `local_id`, `tecnico_id`. Ao mudar o status, `motivo` (opcional) vai para o histórico |
| DELETE | `/api/tickets/<id>` | Equipe técnica, ou o solicitante no próprio chamado aberto | **Exclusão lógica:** o chamado passa para `cancelado` e nada é apagado (comentários, tarefas e histórico ficam). Corpo opcional: `{"motivo": "..."}` |
| GET | `/api/tickets/<id>/history` | Logado | Histórico de status do chamado: quem mudou, de qual para qual, quando e o motivo |
| GET / POST | `/api/tickets/<id>/comments` | Logado | Lista e cria comentários (`mensagem`). O autor é quem está logado |
| GET | `/api/tickets/<id>/tasks` | Logado | Tarefas do chamado |
| POST | `/api/tickets/<id>/tasks` | Equipe técnica | Cria tarefa: `descricao`, `prazo` (`AAAA-MM-DD`) e `responsavel_id` (opcional; padrão: técnico do chamado) |
| GET | `/api/tasks` | Equipe técnica | Lista tarefas. Filtros: `?responsavel_id=`, `?chamado_id=`, `?status=`, `?atrasadas=true` |
| GET | `/api/tasks/<id>` | Logado | Busca uma tarefa |
| PUT | `/api/tasks/<id>` | Equipe técnica | Envie só os campos que mudam: `descricao`, `prazo`, `responsavel_id`, `status` |
| DELETE | `/api/tasks/<id>` | Equipe técnica | Exclui uma tarefa |
| GET | `/api/reports/summary` | Equipe técnica | Relatório: chamados por status, prioridade e categoria; tarefas por status; carga de cada técnico |
| GET | `/api/reports/overdue-tasks` | Equipe técnica | Tarefas atrasadas (prazo vencido e não concluídas) |
| GET | `/api/categories` | Logado | Lista as categorias |
| GET | `/api/locations` | Logado | Lista os locais (Bloco A, Auditório...) |
| POST | `/api/locations` | Admin | Cadastra um local (`nome`, `descricao` opcional). Nome repetido dá 409 |
| GET | `/api/users/technicians` | Logado | Equipe técnica (id, nome e tipo), para escolher responsáveis |
| GET / POST | `/api/users` | Admin | Lista e cadastra usuários (`nome`, `email`, `senha`, `tipo`) |

Valores aceitos: prioridade `baixa`, `media`, `alta`, `urgente`; status do chamado `aberto`, `em_andamento`, `resolvido`, `fechado`, `cancelado`; ordenação `data`, `prioridade`; status da tarefa `pendente`, `em_andamento`, `concluida`; tipo de usuário `usuario`, `tecnico`, `admin`.

Erros vêm sempre como `{"erro": "texto"}`: **400** dado inválido, **401** sem token ou token vencido, **403** perfil sem permissão, **404** não encontrado, **409** a ação quebra uma regra.

## Regras de negócio (validadas no servidor)

1. **Fluxo do chamado:** `aberto → em_andamento → resolvido → fechado`. De `resolvido` dá para reabrir (`em_andamento`). Chamado `aberto` ou `em_andamento` pode ser `cancelado`. Pular etapas dá 409. Chamado `fechado` ou `cancelado` não muda mais.
2. **Só a equipe técnica muda o status.** O solicitante pode cancelar o próprio chamado enquanto ele está aberto.
3. **Quem inicia o atendimento vira o técnico do chamado** (`tecnico_id`), se ninguém foi escolhido antes. A equipe técnica pode trocar o técnico enquanto o chamado não estiver fechado.
4. **Só resolve com todas as tarefas concluídas.**
5. **O solicitante edita só os próprios chamados e só enquanto estão abertos.**
6. **Nenhum chamado é apagado do banco:** excluir é cancelar (exclusão lógica). Toda mudança de status fica em `historico_chamados`.
7. **Tarefas:** só em chamado `aberto` ou `em_andamento` (tarefa de chamado cancelado não muda e não conta como atrasada); fluxo `pendente → em_andamento → concluida`; se a tarefa não tem responsável, quem inicia assume; o responsável é sempre técnico ou admin.
8. **Quem abre o chamado e quem comenta vêm do token**, nunca do corpo da requisição.
9. **E-mail de usuário é único** (repetido dá 409), e a senha tem de 8 a 72 caracteres.
10. **Título do chamado** tem no máximo 150 caracteres.

## Testes automatizados

São 63 testes com **pytest** em `tests/`, cobrindo login, validações, permissões por perfil, o fluxo de status, as tarefas e os relatórios. Eles usam um banco separado, `chamados_teste`, recriado a cada teste: os seus dados não são tocados.

Com o banco local do projeto ligado (`iniciar_banco.bat`), na pasta `backend`:

```bash
"C:\Program Files\PostgreSQL\18\bin\createdb.exe" -h localhost -p 9237 -U chamados_app chamados_teste
```

```bash
pip install -r requirements-dev.txt
```

```bash
python -m pytest -v
```

O `createdb` é só na primeira vez. Para usar outro banco de teste, defina `TEST_DATABASE_URL` (o nome do banco precisa conter "test").

## Banco que já existia

Se o seu banco foi criado antes das tarefas ou dos locais, rode o `estrutura_postgres.sql` de novo: ele só cria o que falta (tabelas `tarefas`, `locais` e `historico_chamados`, coluna `local_id` e status `cancelado`) e não apaga nada.

## Deploy gratuito

1. **Banco (Render):** crie um *PostgreSQL* e rode `estrutura_postgres.sql` nele, pelo DBeaver, pgAdmin ou `psql`, com a *External Database URL*. Não rode os testes nesse banco: use o local.
   **Atualizando um banco que já existe:** rode `estrutura_postgres.sql` de novo **antes** de publicar a API nova. O script pode rodar mais de uma vez: ele cria `locais` e `historico_chamados`, acrescenta `local_id` e o status `cancelado` sem apagar os chamados que já estão lá.
2. **Admin:** no seu computador, com a `DATABASE_URL` apontando para a *External Database URL* do Render, rode o `criar_admin.py` (passo 5 acima).
3. **API (Render):** crie um *Web Service* ligado a este repositório, com:
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `gunicorn app:app`
   - Variáveis de ambiente: `DATABASE_URL`, `JWT_SECRET_KEY` e `FRONTEND_URL` (com o endereço do front na Vercel). Na API, use a *Internal Database URL*.

No plano gratuito, a API dorme após uns 15 minutos sem uso e a primeira chamada pode levar até 1 minuto. Antes de uma apresentação, abra `/api/health` alguns minutos antes.
