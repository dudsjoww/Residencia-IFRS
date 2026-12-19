"""Testes dos endpoints da API de chamados de manutenção.

Rodar, de dentro da pasta backend, com o banco local ligado:
    python -m pytest -v
"""

from datetime import date, timedelta

from conftest import SENHA_PADRAO

ONTEM = (date.today() - timedelta(days=1)).isoformat()
AMANHA = (date.today() + timedelta(days=1)).isoformat()


# ---------------------------------------------------------------------------
# Saúde, login e token
# ---------------------------------------------------------------------------

def test_health_responde(api):
    resposta = api.get("/api/health")
    assert resposta.status_code == 200


def test_login_com_senha_certa_devolve_token(api):
    resposta = api.post("/api/login", {"email": "maria@teste.com", "senha": SENHA_PADRAO})
    corpo = resposta.get_json()
    assert resposta.status_code == 200
    assert corpo["token"]
    assert corpo["usuario"]["tipo"] == "usuario"
    assert "senha_hash" not in corpo["usuario"]


def test_login_com_senha_errada_da_401(api):
    resposta = api.post("/api/login", {"email": "maria@teste.com", "senha": "errada"})
    assert resposta.status_code == 401


def test_login_sem_campos_da_400(api):
    assert api.post("/api/login", {"email": "maria@teste.com"}).status_code == 400


def test_rota_protegida_sem_token_da_401(api):
    assert api.get("/api/tickets").status_code == 401


def test_token_invalido_da_401(api):
    resposta = api.http.get("/api/tickets", headers={"Authorization": "Bearer abc.def.ghi"})
    assert resposta.status_code == 401


def test_login_com_dados_estranhos_nao_derruba_a_api(api):
    for corpo in (["lista"], {"email": ["a"], "senha": "x"}, {"email": "ana@teste.com", "senha": 123}):
        assert api.post("/api/login", corpo).status_code == 400
    longa = {"email": "ana@teste.com", "senha": "x" * 100}
    assert api.post("/api/login", longa).status_code == 401


def test_corpo_que_nao_e_objeto_da_400(api):
    chamado_id = api.novo_chamado("maria")
    assert api.post("/api/tickets", ["lista"], "maria").status_code == 400
    assert api.post("/api/users", ["lista"], "admin").status_code == 400
    assert api.post(f"/api/tickets/{chamado_id}/comments", ["lista"], "maria").status_code == 400


def test_rota_inexistente_devolve_json_404(api):
    resposta = api.get("/api/nao-existe")
    assert resposta.status_code == 404
    assert "erro" in resposta.get_json()


# ---------------------------------------------------------------------------
# Chamados: cadastro e validação
# ---------------------------------------------------------------------------

def test_solicitante_vem_do_token_e_nao_do_corpo(api):
    # Maria tenta abrir um chamado "em nome" do Carlos.
    chamado_id = api.novo_chamado("maria", usuario_id=api.ids["carlos"])

    detalhe = api.get(f"/api/tickets/{chamado_id}", "maria").get_json()
    assert detalhe["usuario_id"] == api.ids["maria"]
    assert detalhe["usuario_nome"] == "Maria Solicitante"
    assert detalhe["categoria_nome"] == "Elétrica"
    assert detalhe["status"] == "aberto"
    assert detalhe["tecnico_id"] is None
    assert detalhe["local_id"] == 1
    assert detalhe["local_nome"] == "Bloco A"


def test_lista_de_chamados_traz_nomes(api):
    api.novo_chamado("maria")
    lista = api.get("/api/tickets", "carlos").get_json()
    assert len(lista) == 1
    assert lista[0]["usuario"] == "Maria Solicitante"
    assert lista[0]["categoria"] == "Elétrica"
    assert lista[0]["local"] == "Bloco A"
    assert lista[0]["tecnico"] is None


def test_cadastro_valida_campos(api):
    base = {"titulo": "Porta", "descricao": "Emperrada", "categoria_id": 4, "local_id": 2}
    assert api.post("/api/tickets", {**base, "titulo": "  "}, "maria").status_code == 400
    assert api.post("/api/tickets", {**base, "prioridade": "altissima"}, "maria").status_code == 400
    assert api.post("/api/tickets", {**base, "categoria_id": "abc"}, "maria").status_code == 400
    assert api.post("/api/tickets", {**base, "categoria_id": 999}, "maria").status_code == 400
    sem_local = {k: v for k, v in base.items() if k != "local_id"}
    assert api.post("/api/tickets", sem_local, "maria").status_code == 400
    assert api.post("/api/tickets", {**base, "local_id": 999}, "maria").status_code == 400
    assert api.post("/api/tickets", base, "maria").status_code == 201


def test_titulo_longo_demais_da_400(api):
    chamado_id = api.novo_chamado("maria", titulo="x" * 150)
    assert api.put(f"/api/tickets/{chamado_id}", {"titulo": "x" * 151}, "maria").status_code == 400
    corpo = {"titulo": "x" * 151, "descricao": "d", "categoria_id": 1, "local_id": 1}
    assert api.post("/api/tickets", corpo, "maria").status_code == 400


def test_id_fora_do_limite_do_banco_da_400(api):
    corpo = {"titulo": "t", "descricao": "d", "categoria_id": 99999999999, "local_id": 1}
    assert api.post("/api/tickets", corpo, "maria").status_code == 400
    assert api.get("/api/tickets/99999999999", "maria").status_code == 404


def test_chamado_inexistente_da_404(api):
    assert api.get("/api/tickets/999", "maria").status_code == 404
    assert api.put("/api/tickets/999", {"status": "em_andamento"}, "tecnico").status_code == 404


# ---------------------------------------------------------------------------
# Chamados: fluxo de status e permissões
# ---------------------------------------------------------------------------

def test_solicitante_nao_muda_status(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.mudar_status(chamado_id, "em_andamento", "maria")
    assert resposta.status_code == 403


def test_tecnico_que_inicia_vira_responsavel(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.mudar_status(chamado_id, "em_andamento", "tecnico")
    chamado = resposta.get_json()["chamado"]

    assert resposta.status_code == 200
    assert chamado["status"] == "em_andamento"
    assert chamado["tecnico_id"] == api.ids["tecnico"]
    assert chamado["tecnico_nome"] == "João Técnico"


def test_transicao_fora_do_fluxo_da_409(api):
    chamado_id = api.novo_chamado("maria")
    assert api.mudar_status(chamado_id, "fechado").status_code == 409
    assert api.mudar_status(chamado_id, "resolvido").status_code == 409


def test_status_invalido_da_400(api):
    chamado_id = api.novo_chamado("maria")
    assert api.mudar_status(chamado_id, "excluido").status_code == 400


def test_fluxo_completo_ate_fechar(api):
    chamado_id = api.novo_chamado("maria")
    assert api.mudar_status(chamado_id, "em_andamento").status_code == 200
    assert api.mudar_status(chamado_id, "resolvido").status_code == 200
    assert api.mudar_status(chamado_id, "fechado", "admin").status_code == 200
    # Fechado é o fim: não volta para nenhum status.
    assert api.mudar_status(chamado_id, "em_andamento").status_code == 409


def test_resolvido_pode_ser_reaberto_e_mantem_tecnico(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento", "tecnico")
    api.mudar_status(chamado_id, "resolvido", "tecnico")

    resposta = api.mudar_status(chamado_id, "em_andamento", "tecnico2")
    assert resposta.status_code == 200
    assert resposta.get_json()["chamado"]["tecnico_id"] == api.ids["tecnico"]


def test_equipe_reatribui_o_tecnico_do_chamado(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento", "tecnico")

    resposta = api.put(f"/api/tickets/{chamado_id}", {"tecnico_id": api.ids["tecnico2"]}, "admin")
    assert resposta.status_code == 200
    chamado = api.get(f"/api/tickets/{chamado_id}", "maria").get_json()
    assert chamado["tecnico_id"] == api.ids["tecnico2"]
    assert chamado["tecnico_nome"] == "Rita Técnica"
    assert chamado["status"] == "em_andamento"


def test_tecnico_escolhido_antes_e_mantido_ao_iniciar(api):
    chamado_id = api.novo_chamado("maria")
    api.put(f"/api/tickets/{chamado_id}", {"tecnico_id": api.ids["tecnico2"]}, "admin")

    resposta = api.mudar_status(chamado_id, "em_andamento", "tecnico")
    assert resposta.status_code == 200
    assert resposta.get_json()["chamado"]["tecnico_id"] == api.ids["tecnico2"]


def test_solicitante_nao_muda_o_tecnico(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"tecnico_id": api.ids["tecnico"]}, "maria")
    assert resposta.status_code == 403


def test_tecnico_do_chamado_precisa_ser_da_equipe(api):
    chamado_id = api.novo_chamado("maria")
    for invalido in (api.ids["carlos"], 99999, "abc", None):
        resposta = api.put(f"/api/tickets/{chamado_id}", {"tecnico_id": invalido}, "admin")
        assert resposta.status_code == 400, invalido


def test_chamado_fechado_nao_muda_de_tecnico(api):
    chamado_id = api.novo_chamado("maria")
    for status in ("em_andamento", "resolvido", "fechado"):
        api.mudar_status(chamado_id, status, "tecnico")

    resposta = api.put(f"/api/tickets/{chamado_id}", {"tecnico_id": api.ids["tecnico2"]}, "admin")
    assert resposta.status_code == 409


def test_nao_resolve_com_tarefa_pendente(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento")
    tarefa_id = api.nova_tarefa(chamado_id).get_json()["tarefa"]["id"]

    assert api.mudar_status(chamado_id, "resolvido").status_code == 409

    api.put(f"/api/tasks/{tarefa_id}", {"status": "em_andamento"}, "tecnico")
    api.put(f"/api/tasks/{tarefa_id}", {"status": "concluida"}, "tecnico")
    assert api.mudar_status(chamado_id, "resolvido").status_code == 200


def test_put_parcial_muda_so_o_campo_enviado(api):
    chamado_id = api.novo_chamado("maria", prioridade="baixa")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"prioridade": "urgente"}, "tecnico")
    chamado = resposta.get_json()["chamado"]

    assert resposta.status_code == 200
    assert chamado["prioridade"] == "urgente"
    assert chamado["titulo"] == "Lâmpada queimada"
    assert chamado["status"] == "aberto"


def test_solicitante_edita_o_proprio_chamado_aberto(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"descricao": "Corredor do bloco B"}, "maria")
    assert resposta.status_code == 200


def test_solicitante_nao_edita_chamado_de_outro(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"titulo": "Outro"}, "carlos")
    assert resposta.status_code == 403


def test_solicitante_nao_edita_chamado_em_atendimento(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"titulo": "Outro"}, "maria")
    assert resposta.status_code == 409


# ---------------------------------------------------------------------------
# Chamados: exclusão lógica (DELETE cancela e preserva o histórico)
# ---------------------------------------------------------------------------

def test_delete_e_exclusao_logica_e_preserva_tudo(api):
    chamado_id = api.novo_chamado("maria")
    api.post(f"/api/tickets/{chamado_id}/comments", {"mensagem": "Alguma novidade?"}, "maria")
    tarefa_id = api.nova_tarefa(chamado_id).get_json()["tarefa"]["id"]

    resposta = api.http.open(
        f"/api/tickets/{chamado_id}",
        method="DELETE",
        json={"motivo": "Aberto em duplicidade"},
        headers={"Authorization": f"Bearer {api.token('tecnico')}"},
    )
    assert resposta.status_code == 200
    assert resposta.get_json()["chamado"]["status"] == "cancelado"

    # O registro continua no banco, com comentários e tarefas.
    detalhe = api.get(f"/api/tickets/{chamado_id}", "admin")
    assert detalhe.status_code == 200
    assert detalhe.get_json()["status"] == "cancelado"
    assert len(api.get(f"/api/tickets/{chamado_id}/comments", "admin").get_json()) == 1
    assert api.get(f"/api/tasks/{tarefa_id}", "admin").status_code == 200

    historico = api.get(f"/api/tickets/{chamado_id}/history", "maria").get_json()
    assert [(h["status_anterior"], h["status_novo"]) for h in historico] == [
        (None, "aberto"),
        ("aberto", "cancelado"),
    ]
    assert historico[-1]["motivo"] == "Aberto em duplicidade"
    assert historico[-1]["usuario"] == "João Técnico"


def test_cancelar_duas_vezes_da_409(api):
    chamado_id = api.novo_chamado("maria")
    assert api.delete(f"/api/tickets/{chamado_id}", "tecnico").status_code == 200
    assert api.delete(f"/api/tickets/{chamado_id}", "tecnico").status_code == 409


def test_cancelar_chamado_inexistente_da_404(api):
    assert api.delete("/api/tickets/999", "admin").status_code == 404


def test_solicitante_cancela_o_proprio_chamado_aberto(api):
    chamado_id = api.novo_chamado("maria")
    assert api.delete(f"/api/tickets/{chamado_id}", "carlos").status_code == 403
    assert api.delete(f"/api/tickets/{chamado_id}", "maria").status_code == 200


def test_solicitante_nao_cancela_chamado_em_atendimento(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento")
    assert api.delete(f"/api/tickets/{chamado_id}", "maria").status_code == 409
    # A equipe técnica ainda pode cancelar.
    assert api.delete(f"/api/tickets/{chamado_id}", "tecnico").status_code == 200


def test_chamado_fechado_nao_e_cancelado(api):
    chamado_id = api.novo_chamado("maria")
    for status in ("em_andamento", "resolvido", "fechado"):
        assert api.mudar_status(chamado_id, status).status_code == 200
    assert api.delete(f"/api/tickets/{chamado_id}", "admin").status_code == 409


def test_chamado_cancelado_nao_muda_mais(api):
    chamado_id = api.novo_chamado("maria")
    tarefa_id = api.nova_tarefa(chamado_id, prazo=ONTEM).get_json()["tarefa"]["id"]
    api.delete(f"/api/tickets/{chamado_id}", "tecnico")

    assert api.mudar_status(chamado_id, "em_andamento").status_code == 409
    assert api.put(f"/api/tickets/{chamado_id}", {"titulo": "Outro"}, "admin").status_code == 409
    assert api.nova_tarefa(chamado_id).status_code == 409
    assert api.put(f"/api/tasks/{tarefa_id}", {"status": "em_andamento"}, "tecnico").status_code == 409
    # A tarefa de um chamado cancelado não conta como atrasada.
    assert api.get("/api/reports/overdue-tasks", "tecnico").get_json() == []


def test_cancelar_pelo_put_registra_historico(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento")
    resposta = api.put(f"/api/tickets/{chamado_id}", {"status": "cancelado", "motivo": "Sem peça"}, "tecnico")
    assert resposta.status_code == 200

    historico = api.get(f"/api/tickets/{chamado_id}/history", "admin").get_json()
    assert [h["status_novo"] for h in historico] == ["aberto", "em_andamento", "cancelado"]
    assert historico[-1]["motivo"] == "Sem peça"


# ---------------------------------------------------------------------------
# Locais, filtros e ordenação
# ---------------------------------------------------------------------------

def test_lista_de_locais_e_cadastro_so_admin(api):
    locais = api.get("/api/locations", "maria").get_json()
    assert "Bloco A" in [l["nome"] for l in locais]

    assert api.post("/api/locations", {"nome": "Sala 204"}, "tecnico").status_code == 403
    assert api.post("/api/locations", {"nome": "  "}, "admin").status_code == 400
    assert api.post("/api/locations", {"nome": "Sala 204"}, "admin").status_code == 201
    assert api.post("/api/locations", {"nome": "Sala 204"}, "admin").status_code == 409


def test_editar_e_excluir_local(api):
    local_id = api.post("/api/locations", {"nome": "Sala 301"}, "admin").get_json()["id"]

    # Só administrador altera os cadastros.
    assert api.put(f"/api/locations/{local_id}", {"nome": "Sala 302"}, "tecnico").status_code == 403
    assert api.delete(f"/api/locations/{local_id}", "maria").status_code == 403

    assert api.put(f"/api/locations/{local_id}", {"nome": " "}, "admin").status_code == 400
    assert api.put(f"/api/locations/{local_id}", {"nome": "Bloco A"}, "admin").status_code == 409
    assert api.put("/api/locations/9999", {"nome": "X"}, "admin").status_code == 404

    resposta = api.put(
        f"/api/locations/{local_id}", {"nome": "Sala 302", "descricao": "Terceiro andar"}, "admin"
    )
    assert resposta.status_code == 200
    locais = api.get("/api/locations", "maria").get_json()
    editado = next(l for l in locais if l["id"] == local_id)
    assert editado["nome"] == "Sala 302"
    assert editado["descricao"] == "Terceiro andar"

    assert api.delete(f"/api/locations/{local_id}", "admin").status_code == 200
    assert api.delete(f"/api/locations/{local_id}", "admin").status_code == 404


def test_local_com_chamados_nao_e_excluido(api):
    api.novo_chamado("maria", local_id=1)

    locais = api.get("/api/locations", "maria").get_json()
    assert next(l for l in locais if l["id"] == 1)["total_chamados"] == 1

    resposta = api.delete("/api/locations/1", "admin")
    assert resposta.status_code == 409
    assert "chamados" in resposta.get_json()["erro"]


def test_cadastro_de_categorias_so_admin(api):
    assert api.post("/api/categories", {"nome": "Limpeza"}, "tecnico").status_code == 403
    assert api.post("/api/categories", {"nome": ""}, "admin").status_code == 400

    resposta = api.post("/api/categories", {"nome": "Limpeza", "descricao": "Faxina"}, "admin")
    assert resposta.status_code == 201
    categoria_id = resposta.get_json()["id"]
    assert api.post("/api/categories", {"nome": "Limpeza"}, "admin").status_code == 409

    assert api.put(f"/api/categories/{categoria_id}", {"nome": "Limpeza geral"}, "admin").status_code == 200
    assert api.put(f"/api/categories/{categoria_id}", {"nome": "Elétrica"}, "admin").status_code == 409
    assert api.put("/api/categories/9999", {"nome": "X"}, "admin").status_code == 404

    categorias = api.get("/api/categories", "maria").get_json()
    assert "Limpeza geral" in [c["nome"] for c in categorias]

    assert api.delete(f"/api/categories/{categoria_id}", "admin").status_code == 200
    assert api.delete(f"/api/categories/{categoria_id}", "admin").status_code == 404


def test_categoria_com_chamados_nao_e_excluida(api):
    api.novo_chamado("maria", categoria_id=1)
    assert api.delete("/api/categories/1", "admin").status_code == 409


def test_editar_o_local_do_chamado(api):
    chamado_id = api.novo_chamado("maria")
    assert api.put(f"/api/tickets/{chamado_id}", {"local_id": 3}, "maria").status_code == 200
    assert api.get(f"/api/tickets/{chamado_id}", "maria").get_json()["local_nome"] == "Auditório"
    assert api.put(f"/api/tickets/{chamado_id}", {"local_id": 999}, "maria").status_code == 400


def test_filtros_da_lista_de_chamados(api):
    a = api.novo_chamado("maria", prioridade="baixa", local_id=1)
    b = api.novo_chamado("maria", prioridade="urgente", local_id=2)
    api.mudar_status(b, "em_andamento")

    def ids(query):
        return [c["id"] for c in api.get("/api/tickets", "maria", query=query).get_json()]

    assert ids({"local_id": 2}) == [b]
    assert ids({"status": "aberto"}) == [a]
    assert ids({"prioridade": "baixa"}) == [a]
    assert api.get("/api/tickets", "maria", query={"status": "xyz"}).status_code == 400
    assert api.get("/api/tickets", "maria", query={"local_id": "abc"}).status_code == 400


def test_ordenacao_por_prioridade_e_por_data(api):
    baixa = api.novo_chamado("maria", prioridade="baixa")
    urgente = api.novo_chamado("maria", prioridade="urgente")
    media = api.novo_chamado("maria", prioridade="media")

    def ids(query):
        return [c["id"] for c in api.get("/api/tickets", "maria", query=query).get_json()]

    assert ids({"ordenar": "prioridade"}) == [urgente, media, baixa]
    assert ids({"ordenar": "data"}) == [media, urgente, baixa]
    assert api.get("/api/tickets", "maria", query={"ordenar": "nome"}).status_code == 400


# ---------------------------------------------------------------------------
# Comentários
# ---------------------------------------------------------------------------

def test_autor_do_comentario_vem_do_token(api):
    chamado_id = api.novo_chamado("maria")
    resposta = api.post(
        f"/api/tickets/{chamado_id}/comments",
        {"mensagem": "Vou olhar hoje", "usuario_id": api.ids["maria"]},
        "tecnico",
    )
    assert resposta.status_code == 201

    comentarios = api.get(f"/api/tickets/{chamado_id}/comments", "maria").get_json()
    assert comentarios[0]["usuario"] == "João Técnico"
    assert comentarios[0]["tipo_usuario"] == "tecnico"


def test_comentario_vazio_da_400(api):
    chamado_id = api.novo_chamado("maria")
    assert api.post(f"/api/tickets/{chamado_id}/comments", {"mensagem": " "}, "maria").status_code == 400


def test_comentario_em_chamado_inexistente_da_404(api):
    assert api.post("/api/tickets/999/comments", {"mensagem": "Oi"}, "maria").status_code == 404


# ---------------------------------------------------------------------------
# Tarefas
# ---------------------------------------------------------------------------

def test_solicitante_nao_cria_tarefa(api):
    chamado_id = api.novo_chamado("maria")
    assert api.nova_tarefa(chamado_id, "maria").status_code == 403


def test_tarefa_sem_responsavel_usa_o_tecnico_do_chamado(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento", "tecnico")

    resposta = api.nova_tarefa(chamado_id, "tecnico2")
    tarefa = resposta.get_json()["tarefa"]

    assert resposta.status_code == 201
    assert tarefa["responsavel_id"] == api.ids["tecnico"]
    assert tarefa["responsavel_nome"] == "João Técnico"
    assert tarefa["status"] == "pendente"
    assert tarefa["prazo"] == "2030-01-10"


def test_tarefa_valida_campos(api):
    chamado_id = api.novo_chamado("maria")
    assert api.nova_tarefa(chamado_id, descricao="ab").status_code == 400
    assert api.nova_tarefa(chamado_id, prazo="10/01/2030").status_code == 400
    assert api.nova_tarefa(chamado_id, responsavel_id=api.ids["maria"]).status_code == 400


def test_nao_cria_tarefa_em_chamado_resolvido(api):
    chamado_id = api.novo_chamado("maria")
    api.mudar_status(chamado_id, "em_andamento")
    api.mudar_status(chamado_id, "resolvido")
    assert api.nova_tarefa(chamado_id).status_code == 409


def test_fluxo_de_status_da_tarefa(api):
    chamado_id = api.novo_chamado("maria")
    tarefa = api.nova_tarefa(chamado_id).get_json()["tarefa"]
    rota = f"/api/tasks/{tarefa['id']}"

    assert api.put(rota, {"responsavel_id": api.ids["tecnico2"]}, "tecnico").status_code == 200
    assert api.put(rota, {"status": "concluida"}, "tecnico").status_code == 409  # pulou etapa

    # Quem já era responsável continua, mesmo que outra pessoa inicie.
    resposta = api.put(rota, {"status": "em_andamento"}, "tecnico")
    assert resposta.status_code == 200
    assert resposta.get_json()["tarefa"]["responsavel_id"] == api.ids["tecnico2"]

    assert api.put(rota, {"status": "concluida"}, "tecnico").status_code == 200
    assert api.put(rota, {"status": "pendente"}, "tecnico").status_code == 409  # não volta


def test_quem_inicia_tarefa_sem_responsavel_assume(api):
    chamado_id = api.novo_chamado("maria")

    for quem in ("tecnico", "admin"):
        # Chamado ainda sem técnico: a tarefa não tem responsável.
        tarefa = api.nova_tarefa(chamado_id).get_json()["tarefa"]
        assert tarefa["responsavel_id"] is None

        resposta = api.put(f"/api/tasks/{tarefa['id']}", {"status": "em_andamento"}, quem)
        assert resposta.status_code == 200
        assert resposta.get_json()["tarefa"]["status"] == "em_andamento"
        assert resposta.get_json()["tarefa"]["responsavel_id"] == api.ids[quem]


def test_solicitante_ve_tarefas_do_chamado_mas_nao_altera(api):
    chamado_id = api.novo_chamado("maria")
    tarefa_id = api.nova_tarefa(chamado_id).get_json()["tarefa"]["id"]

    assert len(api.get(f"/api/tickets/{chamado_id}/tasks", "maria").get_json()) == 1
    assert api.put(f"/api/tasks/{tarefa_id}", {"descricao": "Outra coisa"}, "maria").status_code == 403
    assert api.delete(f"/api/tasks/{tarefa_id}", "maria").status_code == 403


def test_lista_de_tarefas_com_filtros(api):
    chamado_id = api.novo_chamado("maria")
    api.nova_tarefa(chamado_id, responsavel_id=api.ids["tecnico"], prazo=ONTEM)
    api.nova_tarefa(chamado_id, responsavel_id=api.ids["tecnico2"], prazo=AMANHA)

    do_joao = api.get("/api/tasks", "tecnico", {"responsavel_id": api.ids["tecnico"]}).get_json()
    assert len(do_joao) == 1
    assert do_joao[0]["atrasada"] is True

    atrasadas = api.get("/api/tasks", "admin", {"atrasadas": "true"}).get_json()
    assert [t["responsavel_id"] for t in atrasadas] == [api.ids["tecnico"]]

    assert api.get("/api/tasks", "tecnico", {"status": "feita"}).status_code == 400
    assert api.get("/api/tasks", "maria").status_code == 403


def test_excluir_tarefa(api):
    chamado_id = api.novo_chamado("maria")
    tarefa_id = api.nova_tarefa(chamado_id).get_json()["tarefa"]["id"]
    assert api.delete(f"/api/tasks/{tarefa_id}", "tecnico").status_code == 200
    assert api.delete(f"/api/tasks/{tarefa_id}", "tecnico").status_code == 404


# ---------------------------------------------------------------------------
# Relatórios
# ---------------------------------------------------------------------------

def test_relatorio_resumo(api):
    primeiro = api.novo_chamado("maria", prioridade="alta")
    api.novo_chamado("carlos", categoria_id=2)
    api.mudar_status(primeiro, "em_andamento", "tecnico")
    api.nova_tarefa(primeiro, prazo=ONTEM)

    resumo = api.get("/api/reports/summary", "admin").get_json()

    assert resumo["chamados_por_status"] == {"aberto": 1, "em_andamento": 1}
    assert resumo["chamados_por_prioridade"] == {"alta": 1, "media": 1}
    assert resumo["chamados_por_categoria"]["Elétrica"] == 1
    assert resumo["chamados_por_categoria"]["Climatização"] == 0
    assert resumo["tarefas_por_status"] == {"pendente": 1}

    joao = next(t for t in resumo["carga_por_tecnico"] if t["id"] == api.ids["tecnico"])
    assert joao == {
        "id": api.ids["tecnico"],
        "nome": "João Técnico",
        "chamados_em_andamento": 1,
        "tarefas_abertas": 1,
        "tarefas_atrasadas": 1,
    }


def test_relatorio_de_tarefas_atrasadas(api):
    chamado_id = api.novo_chamado("maria")
    api.nova_tarefa(chamado_id, descricao="Atrasada", prazo=ONTEM)
    api.nova_tarefa(chamado_id, descricao="No prazo", prazo=AMANHA)

    atrasadas = api.get("/api/reports/overdue-tasks", "tecnico").get_json()
    assert [t["descricao"] for t in atrasadas] == ["Atrasada"]


def test_relatorios_so_para_equipe_tecnica(api):
    assert api.get("/api/reports/summary", "maria").status_code == 403
    assert api.get("/api/reports/overdue-tasks", "maria").status_code == 403


# ---------------------------------------------------------------------------
# Usuários
# ---------------------------------------------------------------------------

def test_so_admin_lista_e_cria_usuarios(api):
    assert api.get("/api/users", "tecnico").status_code == 403
    novo = {"nome": "Novo", "email": "novo@teste.com", "senha": "12345678", "tipo": "tecnico"}
    assert api.post("/api/users", novo, "tecnico").status_code == 403
    assert api.post("/api/users", novo, "admin").status_code == 201


def test_cadastro_de_usuario_valida_os_campos(api):
    valido = {"nome": "Novo", "email": "novo@teste.com", "senha": "12345678"}
    for mudanca in (
        {"nome": "   "},
        {"nome": "N" * 101},
        {"email": "sem-arroba"},
        {"senha": "1234567"},      # menos de 8
        {"senha": "x" * 73},       # limite do bcrypt
        {"senha": 12345678},       # nao e texto
        {"tipo": "gerente"},
    ):
        resposta = api.post("/api/users", {**valido, **mudanca}, "admin")
        assert resposta.status_code == 400, mudanca


def test_email_repetido_da_409(api):
    repetido = {"nome": "Outra Maria", "email": "maria@teste.com", "senha": "12345678"}
    assert api.post("/api/users", repetido, "admin").status_code == 409


def test_lista_de_tecnicos_para_qualquer_logado(api):
    tecnicos = api.get("/api/users/technicians", "maria").get_json()
    assert {t["tipo"] for t in tecnicos} == {"tecnico", "admin"}
    assert len(tecnicos) == 3
    assert "email" not in tecnicos[0]


def test_tarefas_de_chamado_cancelado_saem_do_relatorio(api):
    chamado_id = api.novo_chamado("maria")
    api.nova_tarefa(chamado_id, prazo="2020-01-01", responsavel_id=api.ids["tecnico"])
    assert api.get("/api/reports/summary", "tecnico").get_json()["tarefas_por_status"] == {"pendente": 1}

    api.delete(f"/api/tickets/{chamado_id}", "tecnico")
    resumo = api.get("/api/reports/summary", "tecnico").get_json()
    assert resumo["tarefas_por_status"] == {}

    # A tarefa continua registrada, marcada como de um chamado cancelado.
    tarefa = api.get(f"/api/tickets/{chamado_id}/tasks", "tecnico").get_json()[0]
    assert tarefa["chamado_status"] == "cancelado"
    assert tarefa["atrasada"] is False
