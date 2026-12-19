import os
from datetime import date, datetime, timedelta, timezone

import bcrypt
import jwt
import psycopg2
from dotenv import load_dotenv

load_dotenv()

from flask import Flask, jsonify, request
from flask_cors import CORS
from functools import wraps
from db import (
    listar_chamados,
    buscar_chamado,
    criar_chamado,
    atualizar_chamado,
    cancelar_chamado,
    listar_historico,
    listar_locais,
    criar_local,
    atualizar_local,
    excluir_local,
    criar_categoria,
    atualizar_categoria,
    excluir_categoria,
    criar_comentario,
    listar_comentarios,
    listar_categorias,
    criar_usuario,
    listar_usuarios,
    buscar_usuario_por_email,
    buscar_usuario,
    listar_tecnicos,
    contar_tarefas_pendentes,
    criar_tarefa,
    buscar_tarefa,
    listar_tarefas,
    atualizar_tarefa,
    excluir_tarefa,
    relatorio_chamados_por_status,
    relatorio_chamados_por_prioridade,
    relatorio_chamados_por_categoria,
    relatorio_tarefas_por_status,
    relatorio_carga_por_tecnico,
)


def token_obrigatorio(funcao):
    @wraps(funcao)
    def decorador(*args, **kwargs):
        autorizacao = request.headers.get("Authorization")

        if not autorizacao:
            return jsonify({"erro": "Token nao informado"}), 401

        partes = autorizacao.split()

        if len(partes) != 2 or partes[0].lower() != "bearer":
            return jsonify({"erro": "Formato do token invalido"}), 401

        token = partes[1]
        chave = os.getenv("JWT_SECRET_KEY")

        try:
            dados = jwt.decode(token, chave, algorithms=["HS256"])

            request.usuario = dados

        except jwt.ExpiredSignatureError:
            return jsonify({"erro": "Token expirado"}), 401

        except jwt.InvalidTokenError:
            return jsonify({"erro": "Token invalido"}), 401

        return funcao(*args, **kwargs)

    return decorador


def tipo_obrigatorio(*tipos_permitidos):
    def decorador(funcao):
        @wraps(funcao)
        def verificar_permissao(*args, **kwargs):

            usuario = getattr(request, "usuario", {})

            if usuario.get("tipo") not in tipos_permitidos:
                return jsonify(
                    {"erro": "Voce nao tem permissao para esta operacao"}
                ), 403

            return funcao(*args, **kwargs)

        return verificar_permissao

    return decorador


app = Flask(__name__)

# Endereços do front que podem chamar a API, separados por vírgula.
# Ex.: FRONTEND_URL=http://localhost:5173,https://chamados.vercel.app
origens_permitidas = [
    origem.strip().rstrip("/")
    for origem in os.getenv(
        "FRONTEND_URL", "http://localhost:5173,http://localhost:5500"
    ).split(",")
    if origem.strip()
]

CORS(app, resources={r"/api/*": {"origins": origens_permitidas}})


# ---------------------------------------------------------------------------
# Regras de negocio
# ---------------------------------------------------------------------------

PRIORIDADES = ["baixa", "media", "alta", "urgente"]

# Para cada status do chamado, os proximos status permitidos.
# "cancelado" e a exclusao logica: o registro fica para preservar o historico.
TRANSICOES_CHAMADO = {
    "aberto": ["em_andamento", "cancelado"],
    "em_andamento": ["resolvido", "cancelado"],
    "resolvido": ["fechado", "em_andamento"],
    "fechado": [],
    "cancelado": [],
}

# Estados finais: o chamado nao muda mais.
STATUS_FINAIS = ["fechado", "cancelado"]

ORDENACOES = ["data", "prioridade"]

# Para cada status da tarefa, os proximos status permitidos.
TRANSICOES_TAREFA = {
    "pendente": ["em_andamento"],
    "em_andamento": ["concluida"],
    "concluida": [],
}


def erro(mensagem, status):
    return jsonify({"erro": mensagem}), status


def usuario_logado_id():
    return request.usuario.get("usuario_id")


def eh_equipe_tecnica():
    # Tecnicos e administradores atendem chamados e cuidam das tarefas.
    return request.usuario.get("tipo") in ["tecnico", "admin"]


def texto(valor):
    return valor.strip() if isinstance(valor, str) else ""


def ler_corpo():
    # JSON da requisicao. Corpo vazio, invalido ou que nao seja um objeto
    # ({...}) vira {}, e cada rota responde 400 pelo campo que faltou.
    dados = request.get_json(silent=True)
    return dados if isinstance(dados, dict) else {}


def ler_inteiro(valor):
    # Devolve o numero inteiro ou None se o valor nao for um inteiro valido.
    if isinstance(valor, bool):
        return None
    try:
        numero = int(valor)
    except (TypeError, ValueError, OverflowError):
        return None
    # Fora do limite do INTEGER do PostgreSQL nao existe registro.
    return numero if abs(numero) <= 2147483647 else None


def ler_data(valor):
    # Aceita "AAAA-MM-DD". Devolve None se a data for invalida.
    try:
        return date.fromisoformat(str(valor))
    except ValueError:
        return None


def chamado_para_json(chamado):
    return {
        "id": chamado[0],
        "titulo": chamado[1],
        "descricao": chamado[2],
        "prioridade": chamado[3],
        "status": chamado[4],
        "usuario_id": chamado[5],
        "tecnico_id": chamado[6],
        "categoria_id": chamado[7],
        "data_criacao": chamado[8],
        "usuario_nome": chamado[9],
        "tecnico_nome": chamado[10],
        "categoria_nome": chamado[11],
        "local_id": chamado[12],
        "local_nome": chamado[13],
    }


def tarefa_para_json(tarefa):
    return {
        "id": tarefa[0],
        "chamado_id": tarefa[1],
        "chamado_titulo": tarefa[2],
        "descricao": tarefa[3],
        "responsavel_id": tarefa[4],
        "responsavel_nome": tarefa[5],
        "prazo": tarefa[6].isoformat(),
        "status": tarefa[7],
        "data_criacao": tarefa[8],
        "atrasada": tarefa[9],
        "chamado_status": tarefa[10],
    }


def validar_responsavel(responsavel_id):
    # O responsavel por um chamado ou tarefa precisa ser tecnico ou administrador.
    usuario = buscar_usuario(responsavel_id)
    return usuario is not None and usuario[2] in ["tecnico", "admin"]


@app.errorhandler(404)
def rota_nao_encontrada(_erro):
    return erro("Rota nao encontrada", 404)


@app.errorhandler(500)
def erro_interno(_erro):
    return erro("Erro interno na API", 500)


@app.errorhandler(405)
def metodo_nao_permitido(_erro):
    return erro("Metodo nao permitido nesta rota", 405)


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"mensagem": "API IF sul funcionando!"})


@app.route("/api/tickets", methods=["GET"])
@token_obrigatorio
def obter_chamados():
    # Filtros opcionais: ?status=aberto&prioridade=alta&local_id=2&categoria_id=1
    # Ordenacao: ?ordenar=prioridade (mais graves primeiro) ou ?ordenar=data
    # (mais recentes primeiro, o padrao).
    status = request.args.get("status") or None
    prioridade = request.args.get("prioridade") or None
    ordenar = request.args.get("ordenar") or "data"

    if status is not None and status not in TRANSICOES_CHAMADO:
        return erro("Status invalido. Use: " + ", ".join(TRANSICOES_CHAMADO), 400)

    if prioridade is not None and prioridade not in PRIORIDADES:
        return erro("Prioridade invalida. Use: " + ", ".join(PRIORIDADES), 400)

    if ordenar not in ORDENACOES:
        return erro("Ordenacao invalida. Use: " + ", ".join(ORDENACOES), 400)

    filtros = {}

    for campo in ["local_id", "categoria_id"]:
        if request.args.get(campo):
            filtros[campo] = ler_inteiro(request.args.get(campo))

            if filtros[campo] is None:
                return erro(f"{campo} deve ser um numero inteiro", 400)

    try:
        chamados = listar_chamados(
            status=status, prioridade=prioridade, ordenar=ordenar, **filtros
        )

    except Exception:
        app.logger.exception("Erro ao listar chamados")
        return erro("Nao foi possivel listar os chamados", 500)

    resultado = []

    for chamado in chamados:
        resultado.append(
            {
                "id": chamado[0],
                "titulo": chamado[1],
                "descricao": chamado[2],
                "prioridade": chamado[3],
                "status": chamado[4],
                "usuario": chamado[5],
                "categoria": chamado[6],
                "data_criacao": chamado[7],
                "local_id": chamado[8],
                "local": chamado[9],
                "tecnico_id": chamado[10],
                "tecnico": chamado[11],
            }
        )

    return jsonify(resultado), 200


@app.route("/api/tickets/<int:ticket_id>", methods=["GET"])
@token_obrigatorio
def obter_chamado(ticket_id):
    chamado = buscar_chamado(ticket_id)

    if chamado is None:
        return jsonify({"erro": "Chamado nao encontrado"}), 404

    return jsonify(chamado_para_json(chamado)), 200


@app.route("/api/tickets", methods=["POST"])
@token_obrigatorio
def cadastrar_chamado():
    dados = ler_corpo()

    titulo = texto(dados.get("titulo"))
    descricao = texto(dados.get("descricao"))
    prioridade = dados.get("prioridade", "media")
    categoria_id = ler_inteiro(dados.get("categoria_id"))
    local_id = ler_inteiro(dados.get("local_id"))

    if not titulo:
        return erro("Campo obrigatorio: titulo", 400)

    if len(titulo) > 150:
        return erro("O titulo deve ter no maximo 150 caracteres", 400)

    if not descricao:
        return erro("Campo obrigatorio: descricao", 400)

    if categoria_id is None:
        return erro("Campo obrigatorio: categoria_id (numero inteiro)", 400)

    if local_id is None:
        return erro("Campo obrigatorio: local_id (numero inteiro)", 400)

    if prioridade not in PRIORIDADES:
        return erro("Prioridade invalida. Use: " + ", ".join(PRIORIDADES), 400)

    try:
        # O solicitante e sempre quem esta logado (vem do token),
        # nunca um id enviado no corpo da requisicao.
        chamado_id = criar_chamado(
            titulo, descricao, prioridade, usuario_logado_id(), categoria_id,
            local_id,
        )

        return jsonify(
            {"mensagem": "Chamado cadastrado com sucesso", "id": chamado_id}
        ), 201

    except psycopg2.errors.ForeignKeyViolation:
        return erro("Categoria ou local nao encontrado", 400)

    except Exception:
        app.logger.exception("Erro ao cadastrar chamado")

        return erro("Nao foi possivel cadastrar o chamado", 500)


@app.route("/api/login", methods=["POST"])
def login():
    dados = ler_corpo()

    email = texto(dados.get("email"))
    senha = dados.get("senha")

    if not email or not senha or not isinstance(senha, str):
        return jsonify({"erro": "Email e senha sao obrigatorios"}), 400

    chave = os.getenv("JWT_SECRET_KEY")

    if not chave:
        return jsonify({"erro": "Configuracao de autenticacao ausente"}), 500

    try:
        usuario = buscar_usuario_por_email(email)

        # O bcrypt aceita ate 72 bytes: senha maior nunca e a cadastrada.
        if usuario is None or len(senha.encode("utf-8")) > 72:
            return jsonify({"erro": "Email ou senha incorretos"}), 401

        senha_correta = bcrypt.checkpw(
            senha.encode("utf-8"), usuario[3].encode("utf-8")
        )

        if not senha_correta:
            return jsonify({"erro": "Email ou senha incorretos"}), 401

        payload = {
            "usuario_id": usuario[0],
            "tipo": usuario[4],
            "exp": datetime.now(timezone.utc) + timedelta(hours=2),
        }

        token = jwt.encode(payload, chave, algorithm="HS256")

        return jsonify(
            {
                "mensagem": "Login realizado com sucesso",
                "token": token,
                "usuario": {
                    "id": usuario[0],
                    "nome": usuario[1],
                    "email": usuario[2],
                    "tipo": usuario[4],
                },
            }
        ), 200

    except Exception:
        app.logger.exception("Erro durante o login")
        return jsonify({"erro": "Nao foi possivel realizar o login"}), 500


@app.route("/api/tickets/<int:ticket_id>", methods=["PUT"])
@token_obrigatorio
def editar_chamado(ticket_id):
    # Aceita so os campos que mudaram; os outros continuam como estao.
    dados = ler_corpo()

    try:
        atual = buscar_chamado(ticket_id)

        if atual is None:
            return erro("Chamado nao encontrado", 404)

        atual = chamado_para_json(atual)

        titulo = texto(dados.get("titulo", atual["titulo"]))
        descricao = texto(dados.get("descricao", atual["descricao"]))
        prioridade = dados.get("prioridade", atual["prioridade"])
        status = dados.get("status", atual["status"])
        categoria_id = ler_inteiro(dados.get("categoria_id", atual["categoria_id"]))
        local_id = atual["local_id"]

        if "local_id" in dados:
            local_id = ler_inteiro(dados["local_id"])

            if local_id is None:
                return erro("Local deve ser um numero inteiro", 400)

        if not titulo or not descricao:
            return erro("Titulo e descricao nao podem ficar vazios", 400)

        if len(titulo) > 150:
            return erro("O titulo deve ter no maximo 150 caracteres", 400)

        if prioridade not in PRIORIDADES:
            return erro("Prioridade invalida. Use: " + ", ".join(PRIORIDADES), 400)

        if not isinstance(status, str) or status not in TRANSICOES_CHAMADO:
            return erro("Status invalido. Use: " + ", ".join(TRANSICOES_CHAMADO), 400)

        if categoria_id is None:
            return erro("Categoria deve ser um numero inteiro", 400)

        mudou_dados = (
            titulo != atual["titulo"]
            or descricao != atual["descricao"]
            or prioridade != atual["prioridade"]
            or categoria_id != atual["categoria_id"]
            or local_id != atual["local_id"]
        )

        # Regra 0: chamado cancelado e registro de historico, nao muda mais.
        if atual["status"] == "cancelado" and (
            mudou_dados or status != "cancelado" or "tecnico_id" in dados
        ):
            return erro("Chamado cancelado nao pode ser alterado", 409)

        # Regra 1: o solicitante so edita o proprio chamado enquanto
        # ele esta aberto. A equipe tecnica edita qualquer chamado.
        if mudou_dados and not eh_equipe_tecnica():
            if atual["usuario_id"] != usuario_logado_id():
                return erro("Voce so pode editar os seus chamados", 403)

            if atual["status"] != "aberto":
                return erro(
                    "So e possivel editar um chamado enquanto ele esta aberto", 409
                )

        tecnico_id = atual["tecnico_id"]

        # Regra 2: a equipe tecnica pode trocar o tecnico do chamado
        # enquanto ele nao estiver fechado.
        if "tecnico_id" in dados:
            novo_tecnico_id = ler_inteiro(dados["tecnico_id"])

            if novo_tecnico_id is None:
                return erro("Tecnico deve ser um numero inteiro", 400)

            if novo_tecnico_id != tecnico_id:
                if not eh_equipe_tecnica():
                    return erro(
                        "Somente tecnicos ou administradores podem mudar o tecnico", 403
                    )

                if atual["status"] in STATUS_FINAIS:
                    return erro(
                        "Nao e possivel mudar o tecnico de um chamado "
                        + atual["status"],
                        409,
                    )

                if not validar_responsavel(novo_tecnico_id):
                    return erro(
                        "O tecnico do chamado deve ser um tecnico ou administrador", 400
                    )

                tecnico_id = novo_tecnico_id

        if status != atual["status"]:
            # Regra 3: so tecnicos e administradores mudam o status.
            if not eh_equipe_tecnica():
                return erro(
                    "Somente tecnicos ou administradores podem mudar o status", 403
                )

            # Regra 4: o status segue um fluxo fixo.
            if status not in TRANSICOES_CHAMADO[atual["status"]]:
                return erro(
                    f"Mudanca de status nao permitida: {atual['status']} -> {status}",
                    409,
                )

            # Regra 5: quem inicia o atendimento vira o tecnico do chamado,
            # a nao ser que um tecnico ja tenha sido escolhido antes.
            if atual["status"] == "aberto" and tecnico_id is None:
                tecnico_id = usuario_logado_id()

            # Regra 6: so resolve quando todas as tarefas estao concluidas.
            if status == "resolvido" and contar_tarefas_pendentes(ticket_id) > 0:
                return erro(
                    "Existem tarefas pendentes. Conclua todas antes de resolver o chamado",
                    409,
                )

        historico = None

        if status != atual["status"]:
            historico = (usuario_logado_id(), atual["status"], texto(dados.get("motivo")) or None)

        atualizar_chamado(
            ticket_id, titulo, descricao, prioridade, status, categoria_id,
            tecnico_id, local_id, historico,
        )

        return jsonify(
            {
                "mensagem": "Chamado atualizado com sucesso",
                "chamado": chamado_para_json(buscar_chamado(ticket_id)),
            }
        ), 200

    except psycopg2.errors.ForeignKeyViolation:
        return erro("Categoria ou local nao encontrado", 400)

    except Exception:
        app.logger.exception("Erro ao atualizar chamado")
        return erro("Nao foi possivel atualizar o chamado", 500)


@app.route("/api/tickets/<int:ticket_id>", methods=["DELETE"])
@token_obrigatorio
def remover_chamado(ticket_id):
    # Exclusao logica (briefing, secao 7): o chamado nao some do banco.
    # Ele passa para "cancelado", com comentarios e tarefas preservados, e o
    # cancelamento fica no historico com quem cancelou, quando e o motivo.
    # Corpo opcional: {"motivo": "texto"}.
    dados = ler_corpo()
    motivo = texto(dados.get("motivo")) or None

    try:
        atual = buscar_chamado(ticket_id)

        if atual is None:
            return erro("Chamado nao encontrado", 404)

        atual = chamado_para_json(atual)

        # A equipe tecnica cancela qualquer chamado. O solicitante cancela
        # so o proprio chamado, e so enquanto ninguem comecou a atender.
        if not eh_equipe_tecnica():
            if atual["usuario_id"] != usuario_logado_id():
                return erro("Voce so pode cancelar os seus chamados", 403)

            if atual["status"] != "aberto":
                return erro(
                    "So e possivel cancelar o seu chamado enquanto ele esta aberto",
                    409,
                )

        if atual["status"] == "cancelado":
            return erro("Este chamado ja esta cancelado", 409)

        if "cancelado" not in TRANSICOES_CHAMADO[atual["status"]]:
            return erro(
                f"Chamado {atual['status']} nao pode ser cancelado", 409
            )

        cancelar_chamado(ticket_id, usuario_logado_id(), atual["status"], motivo)

        return jsonify(
            {
                "mensagem": "Chamado cancelado com sucesso (exclusao logica)",
                "chamado": chamado_para_json(buscar_chamado(ticket_id)),
            }
        ), 200

    except Exception:
        app.logger.exception("Erro ao cancelar chamado")
        return erro("Nao foi possivel cancelar o chamado", 500)


@app.route("/api/tickets/<int:ticket_id>/history", methods=["GET"])
@token_obrigatorio
def obter_historico(ticket_id):
    try:
        if buscar_chamado(ticket_id) is None:
            return erro("Chamado nao encontrado", 404)

        return jsonify(
            [
                {
                    "id": h[0],
                    "status_anterior": h[1],
                    "status_novo": h[2],
                    "motivo": h[3],
                    "usuario": h[4],
                    "data_criacao": h[5],
                }
                for h in listar_historico(ticket_id)
            ]
        ), 200

    except Exception:
        app.logger.exception("Erro ao listar historico")
        return erro("Nao foi possivel listar o historico", 500)


@app.route("/api/tickets/<int:ticket_id>/comments", methods=["POST"])
@token_obrigatorio
def cadastrar_comentario(ticket_id):
    dados = ler_corpo()

    mensagem = texto(dados.get("mensagem"))

    if not mensagem:
        return erro("Campo obrigatorio: mensagem", 400)

    try:
        # Verifica se o chamado existe
        if buscar_chamado(ticket_id) is None:
            return jsonify({"erro": "Chamado nao encontrado"}), 404

        # O autor e sempre quem esta logado (vem do token).
        comentario_id = criar_comentario(ticket_id, usuario_logado_id(), mensagem)

        return jsonify(
            {"mensagem": "Comentario cadastrado com sucesso", "id": comentario_id}
        ), 201

    except Exception:
        app.logger.exception("Erro ao cadastrar comentario")
        return jsonify({"erro": "Nao foi possivel cadastrar comentario"}), 500


@app.route("/api/tickets/<int:ticket_id>/comments", methods=["GET"])
@token_obrigatorio
def obter_comentarios(ticket_id):
    try:
        if buscar_chamado(ticket_id) is None:
            return jsonify({"erro": "Chamado nao encontrado"}), 404

        comentarios = listar_comentarios(ticket_id)

        resultado = []

        for comentario in comentarios:
            resultado.append(
                {
                    "id": comentario[0],
                    "mensagem": comentario[1],
                    "usuario": comentario[2],
                    "tipo_usuario": comentario[3],
                    "data_criacao": comentario[4],
                }
            )

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar comentarios")
        return jsonify({"erro": "Nao foi possivel listar comentarios"}), 500


@app.route("/api/categories", methods=["GET"])
@token_obrigatorio
def obter_categorias():
    try:
        categorias = listar_categorias()

        resultado = []

        for categoria in categorias:
            resultado.append(
                {
                    "id": categoria[0],
                    "nome": categoria[1],
                    "descricao": categoria[2],
                    "total_chamados": categoria[3],
                }
            )

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar categorias")
        return jsonify({"erro": "Nao foi possivel listar categorias"}), 500


@app.route("/api/locations", methods=["GET"])
@token_obrigatorio
def obter_locais():
    try:
        return jsonify(
            [
                {"id": l[0], "nome": l[1], "descricao": l[2], "total_chamados": l[3]}
                for l in listar_locais()
            ]
        ), 200

    except Exception:
        app.logger.exception("Erro ao listar locais")
        return erro("Nao foi possivel listar os locais", 500)


@app.route("/api/locations", methods=["POST"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def cadastrar_local():
    dados = ler_corpo()

    nome = texto(dados.get("nome"))
    descricao = texto(dados.get("descricao")) or None

    if not nome or len(nome) > 100:
        return erro("Campo obrigatorio: nome (ate 100 caracteres)", 400)

    try:
        local_id = criar_local(nome, descricao)
        return jsonify({"mensagem": "Local cadastrado com sucesso", "id": local_id}), 201

    except psycopg2.errors.UniqueViolation:
        return erro("Ja existe um local com este nome", 409)

    except Exception:
        app.logger.exception("Erro ao cadastrar local")
        return erro("Nao foi possivel cadastrar o local", 500)


@app.route("/api/locations/<int:location_id>", methods=["PUT"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def editar_local(location_id):
    dados = ler_corpo()

    nome = texto(dados.get("nome"))
    descricao = texto(dados.get("descricao")) or None

    if not nome or len(nome) > 100:
        return erro("Campo obrigatorio: nome (ate 100 caracteres)", 400)

    try:
        if not atualizar_local(location_id, nome, descricao):
            return erro("Local nao encontrado", 404)

        return jsonify({"mensagem": "Local atualizado com sucesso"}), 200

    except psycopg2.errors.UniqueViolation:
        return erro("Ja existe um local com este nome", 409)

    except Exception:
        app.logger.exception("Erro ao atualizar local")
        return erro("Nao foi possivel atualizar o local", 500)


@app.route("/api/locations/<int:location_id>", methods=["DELETE"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def remover_local(location_id):
    try:
        if not excluir_local(location_id):
            return erro("Local nao encontrado", 404)

        return jsonify({"mensagem": "Local excluido com sucesso"}), 200

    except psycopg2.errors.ForeignKeyViolation:
        # Ha chamados neste local: o historico deles nao pode perder o local.
        return erro("Este local ja tem chamados e nao pode ser excluido", 409)

    except Exception:
        app.logger.exception("Erro ao excluir local")
        return erro("Nao foi possivel excluir o local", 500)


@app.route("/api/categories", methods=["POST"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def cadastrar_categoria():
    dados = ler_corpo()

    nome = texto(dados.get("nome"))
    descricao = texto(dados.get("descricao")) or None

    if not nome or len(nome) > 80:
        return erro("Campo obrigatorio: nome (ate 80 caracteres)", 400)

    try:
        categoria_id = criar_categoria(nome, descricao)
        return jsonify(
            {"mensagem": "Categoria cadastrada com sucesso", "id": categoria_id}
        ), 201

    except psycopg2.errors.UniqueViolation:
        return erro("Ja existe uma categoria com este nome", 409)

    except Exception:
        app.logger.exception("Erro ao cadastrar categoria")
        return erro("Nao foi possivel cadastrar a categoria", 500)


@app.route("/api/categories/<int:category_id>", methods=["PUT"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def editar_categoria(category_id):
    dados = ler_corpo()

    nome = texto(dados.get("nome"))
    descricao = texto(dados.get("descricao")) or None

    if not nome or len(nome) > 80:
        return erro("Campo obrigatorio: nome (ate 80 caracteres)", 400)

    try:
        if not atualizar_categoria(category_id, nome, descricao):
            return erro("Categoria nao encontrada", 404)

        return jsonify({"mensagem": "Categoria atualizada com sucesso"}), 200

    except psycopg2.errors.UniqueViolation:
        return erro("Ja existe uma categoria com este nome", 409)

    except Exception:
        app.logger.exception("Erro ao atualizar categoria")
        return erro("Nao foi possivel atualizar a categoria", 500)


@app.route("/api/categories/<int:category_id>", methods=["DELETE"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def remover_categoria(category_id):
    try:
        if not excluir_categoria(category_id):
            return erro("Categoria nao encontrada", 404)

        return jsonify({"mensagem": "Categoria excluida com sucesso"}), 200

    except psycopg2.errors.ForeignKeyViolation:
        return erro("Esta categoria ja tem chamados e nao pode ser excluida", 409)

    except Exception:
        app.logger.exception("Erro ao excluir categoria")
        return erro("Nao foi possivel excluir a categoria", 500)


@app.route("/api/users", methods=["GET"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def obter_usuarios():
    try:
        usuarios = listar_usuarios()

        resultado = []

        for usuario in usuarios:
            resultado.append(
                {
                    "id": usuario[0],
                    "nome": usuario[1],
                    "email": usuario[2],
                    "tipo": usuario[3],
                    "data_criacao": usuario[4],
                }
            )

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar usuarios")
        return jsonify({"erro": "Nao foi possivel listar usuarios"}), 500


@app.route("/api/users", methods=["POST"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def cadastrar_usuario():
    dados = ler_corpo()

    nome = texto(dados.get("nome"))
    email = texto(dados.get("email"))
    senha = dados.get("senha") if isinstance(dados.get("senha"), str) else ""

    for campo, valor in [("nome", nome), ("email", email), ("senha", senha)]:
        if not valor:
            return erro(f"Campo obrigatorio: {campo}", 400)

    if len(nome) > 100:
        return erro("O nome deve ter no maximo 100 caracteres", 400)

    if "@" not in email or len(email) > 150:
        return erro("Informe um email valido", 400)

    # Mesma regra da tela e do criar_admin.py. O limite de 72 bytes e do bcrypt.
    if len(senha) < 8 or len(senha.encode("utf-8")) > 72:
        return erro("A senha deve ter de 8 a 72 caracteres", 400)

    tipo = dados.get("tipo", "usuario")

    if tipo not in ["usuario", "tecnico", "admin"]:
        return jsonify({"erro": "Tipo de usuario invalido"}), 400

    try:
        usuario_id = criar_usuario(nome, email, senha, tipo)

        return jsonify(
            {"mensagem": "Usuario cadastrado com sucesso", "id": usuario_id}
        ), 201

    except psycopg2.errors.UniqueViolation:
        return erro("Ja existe um usuario com este email", 409)

    except Exception:
        app.logger.exception("Erro ao cadastrar usuario")
        return jsonify({"erro": "Nao foi possivel cadastrar usuario"}), 500


@app.route("/api/users/technicians", methods=["GET"])
@token_obrigatorio
def obter_tecnicos():
    # Nomes da equipe tecnica, para escolher o responsavel de uma tarefa.
    try:
        return jsonify(
            [{"id": u[0], "nome": u[1], "tipo": u[2]} for u in listar_tecnicos()]
        ), 200

    except Exception:
        app.logger.exception("Erro ao listar tecnicos")
        return erro("Nao foi possivel listar tecnicos", 500)


# ---------------------------------------------------------------------------
# Tarefas
# ---------------------------------------------------------------------------


@app.route("/api/tickets/<int:ticket_id>/tasks", methods=["GET"])
@token_obrigatorio
def obter_tarefas_do_chamado(ticket_id):
    try:
        if buscar_chamado(ticket_id) is None:
            return erro("Chamado nao encontrado", 404)

        tarefas = listar_tarefas(chamado_id=ticket_id)

        return jsonify([tarefa_para_json(t) for t in tarefas]), 200

    except Exception:
        app.logger.exception("Erro ao listar tarefas do chamado")
        return erro("Nao foi possivel listar as tarefas", 500)


@app.route("/api/tickets/<int:ticket_id>/tasks", methods=["POST"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def cadastrar_tarefa(ticket_id):
    dados = ler_corpo()

    try:
        chamado = buscar_chamado(ticket_id)

        if chamado is None:
            return erro("Chamado nao encontrado", 404)

        chamado = chamado_para_json(chamado)

        if chamado["status"] not in ["aberto", "em_andamento"]:
            return erro(
                "Nao e possivel criar tarefas em chamado resolvido, fechado ou cancelado",
                409,
            )

        descricao = texto(dados.get("descricao"))

        if len(descricao) < 3 or len(descricao) > 200:
            return erro("Descreva a tarefa (de 3 a 200 caracteres)", 400)

        prazo = ler_data(dados.get("prazo"))

        if prazo is None:
            return erro("Informe o prazo no formato AAAA-MM-DD", 400)

        # Sem responsavel informado, fica com o tecnico do chamado.
        responsavel_id = dados.get("responsavel_id") or chamado["tecnico_id"]

        if responsavel_id is not None:
            responsavel_id = ler_inteiro(responsavel_id)

            if responsavel_id is None or not validar_responsavel(responsavel_id):
                return erro("O responsavel deve ser um tecnico ou administrador", 400)

        tarefa_id = criar_tarefa(ticket_id, descricao, responsavel_id, prazo)

        return jsonify(
            {
                "mensagem": "Tarefa cadastrada com sucesso",
                "tarefa": tarefa_para_json(buscar_tarefa(tarefa_id)),
            }
        ), 201

    except Exception:
        app.logger.exception("Erro ao cadastrar tarefa")
        return erro("Nao foi possivel cadastrar a tarefa", 500)


@app.route("/api/tasks", methods=["GET"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def obter_tarefas():
    # Filtros opcionais: ?responsavel_id=3&status=pendente&atrasadas=true
    filtros = {}

    for campo in ["responsavel_id", "chamado_id"]:
        if request.args.get(campo):
            filtros[campo] = ler_inteiro(request.args.get(campo))

            if filtros[campo] is None:
                return erro(f"{campo} deve ser um numero inteiro", 400)

    status = request.args.get("status")

    if status and status not in TRANSICOES_TAREFA:
        return erro("Status invalido. Use: " + ", ".join(TRANSICOES_TAREFA), 400)

    try:
        tarefas = listar_tarefas(
            status=status or None,
            somente_atrasadas=request.args.get("atrasadas") == "true",
            **filtros,
        )

        return jsonify([tarefa_para_json(t) for t in tarefas]), 200

    except Exception:
        app.logger.exception("Erro ao listar tarefas")
        return erro("Nao foi possivel listar as tarefas", 500)


@app.route("/api/tasks/<int:task_id>", methods=["GET"])
@token_obrigatorio
def obter_tarefa(task_id):
    try:
        tarefa = buscar_tarefa(task_id)

        if tarefa is None:
            return erro("Tarefa nao encontrada", 404)

        return jsonify(tarefa_para_json(tarefa)), 200

    except Exception:
        app.logger.exception("Erro ao buscar tarefa")
        return erro("Nao foi possivel buscar a tarefa", 500)


@app.route("/api/tasks/<int:task_id>", methods=["PUT"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def editar_tarefa(task_id):
    # Aceita so os campos que mudaram: descricao, prazo, responsavel_id, status.
    dados = ler_corpo()

    try:
        atual = buscar_tarefa(task_id)

        if atual is None:
            return erro("Tarefa nao encontrada", 404)

        atual = tarefa_para_json(atual)

        chamado = buscar_chamado(atual["chamado_id"])

        if chamado is not None and chamado[4] == "cancelado":
            return erro("Tarefa de chamado cancelado nao pode ser alterada", 409)

        descricao = texto(dados.get("descricao", atual["descricao"]))

        if len(descricao) < 3 or len(descricao) > 200:
            return erro("Descreva a tarefa (de 3 a 200 caracteres)", 400)

        prazo = ler_data(dados.get("prazo", atual["prazo"]))

        if prazo is None:
            return erro("Informe o prazo no formato AAAA-MM-DD", 400)

        responsavel_id = atual["responsavel_id"]

        if "responsavel_id" in dados:
            responsavel_id = ler_inteiro(dados["responsavel_id"])

            if responsavel_id is None or not validar_responsavel(responsavel_id):
                return erro("O responsavel deve ser um tecnico ou administrador", 400)

        status = dados.get("status", atual["status"])

        if not isinstance(status, str) or status not in TRANSICOES_TAREFA:
            return erro("Status invalido. Use: " + ", ".join(TRANSICOES_TAREFA), 400)

        if status != atual["status"]:
            if status not in TRANSICOES_TAREFA[atual["status"]]:
                return erro(
                    f"Mudanca de status nao permitida: {atual['status']} -> {status}",
                    409,
                )

            # Tarefa sem responsavel: quem inicia assume.
            if status == "em_andamento" and responsavel_id is None:
                responsavel_id = usuario_logado_id()

        atualizar_tarefa(task_id, descricao, responsavel_id, prazo, status)

        return jsonify(
            {
                "mensagem": "Tarefa atualizada com sucesso",
                "tarefa": tarefa_para_json(buscar_tarefa(task_id)),
            }
        ), 200

    except Exception:
        app.logger.exception("Erro ao atualizar tarefa")
        return erro("Nao foi possivel atualizar a tarefa", 500)


@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def remover_tarefa(task_id):
    try:
        if not excluir_tarefa(task_id):
            return erro("Tarefa nao encontrada", 404)

        return jsonify({"mensagem": "Tarefa excluida com sucesso"}), 200

    except Exception:
        app.logger.exception("Erro ao excluir tarefa")
        return erro("Nao foi possivel excluir a tarefa", 500)


# ---------------------------------------------------------------------------
# Relatorios (so equipe tecnica)
# ---------------------------------------------------------------------------


@app.route("/api/reports/summary", methods=["GET"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def relatorio_resumo():
    try:
        return jsonify(
            {
                "chamados_por_status": dict(relatorio_chamados_por_status()),
                "chamados_por_prioridade": dict(relatorio_chamados_por_prioridade()),
                "chamados_por_categoria": dict(relatorio_chamados_por_categoria()),
                "tarefas_por_status": dict(relatorio_tarefas_por_status()),
                "carga_por_tecnico": [
                    {
                        "id": linha[0],
                        "nome": linha[1],
                        "chamados_em_andamento": linha[2],
                        "tarefas_abertas": linha[3],
                        "tarefas_atrasadas": linha[4],
                    }
                    for linha in relatorio_carga_por_tecnico()
                ],
            }
        ), 200

    except Exception:
        app.logger.exception("Erro ao gerar relatorio")
        return erro("Nao foi possivel gerar o relatorio", 500)


@app.route("/api/reports/overdue-tasks", methods=["GET"])
@token_obrigatorio
@tipo_obrigatorio("tecnico", "admin")
def relatorio_tarefas_atrasadas():
    try:
        tarefas = listar_tarefas(somente_atrasadas=True)
        return jsonify([tarefa_para_json(t) for t in tarefas]), 200

    except Exception:
        app.logger.exception("Erro ao listar tarefas atrasadas")
        return erro("Nao foi possivel listar as tarefas atrasadas", 500)


if __name__ == "__main__":
    app.run(debug=False)
