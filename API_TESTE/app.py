import os
import bcrypt
import jwt

from datetime import datetime, timedelta, timezone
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
    excluir_chamado,
    criar_comentario,
    listar_comentarios,
    listar_categorias,
    criar_usuario,
    listar_usuarios,
    buscar_usuario_por_email
)
def token_obrigatorio(funcao):
    @wraps(funcao)
    def decorador(*args, **kwargs):
        autorizacao = request.headers.get("Authorization")

        if not autorizacao:
            return jsonify({
                "erro": "Token nao informado"
            }), 401

        partes = autorizacao.split()

        if len(partes) != 2 or partes[0].lower() != "bearer":
            return jsonify({
                "erro": "Formato do token invalido"
            }), 401

        token = partes[1]
        chave = os.getenv("JWT_SECRET_KEY")

        try:
            dados = jwt.decode(
                token,
                chave,
                algorithms=["HS256"]
            )

            request.usuario = dados

        except jwt.ExpiredSignatureError:
            return jsonify({
                "erro": "Token expirado"
            }), 401

        except jwt.InvalidTokenError:
            return jsonify({
                "erro": "Token invalido"
            }), 401

        return funcao(*args, **kwargs)
    return decorador
    
def tipo_obrigatorio(*tipos_permitidos):
    def decorador(funcao):
        @wraps(funcao)
        def verificar_permissao(*args, **kwargs):

            usuario = getattr(request, "usuario", {})

            if usuario.get("tipo") not in tipos_permitidos:
                return jsonify({
                    "erro": "Voce nao tem permissao para esta operacao"
                }), 403

            return funcao(*args, **kwargs)

        return verificar_permissao
    
    return decorador

app = Flask(__name__)

# Endereços do front que podem chamar a API, separados por vírgula.
# Ex.: FRONTEND_URL=http://localhost:5173,https://chamados.vercel.app
origens_permitidas = [
    origem.strip()
    for origem in os.getenv(
        "FRONTEND_URL",
        "http://localhost:5173,http://localhost:5500"
    ).split(",")
    if origem.strip()
]

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": origens_permitidas
        }
    }
)


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "mensagem": "API IF sul funcionando!"
    })


@app.route("/api/tickets", methods=["GET"])
@token_obrigatorio
def obter_chamados():
    chamados = listar_chamados()

    resultado = []

    for chamado in chamados:
        resultado.append({
            "id": chamado[0],
            "titulo": chamado[1],
            "descricao": chamado[2],
            "prioridade": chamado[3],
            "status": chamado[4],
            "usuario": chamado[5],
            "categoria": chamado[6],
            "data_criacao": chamado[7]
        })

    return jsonify(resultado), 200


@app.route("/api/tickets/<int:ticket_id>", methods=["GET"])
@token_obrigatorio
def obter_chamado(ticket_id):
    chamado = buscar_chamado(ticket_id)

    if chamado is None:
        return jsonify({
            "erro": "Chamado nao encontrado"
        }), 404

    resultado = {
        "id": chamado[0],
        "titulo": chamado[1],
        "descricao": chamado[2],
        "prioridade": chamado[3],
        "status": chamado[4],
        "usuario_id": chamado[5],
        "tecnico_id": chamado[6],
        "categoria_id": chamado[7],
        "data_criacao": chamado[8]
    }

    return jsonify(resultado), 200


@app.route("/api/tickets", methods=["POST"])
@token_obrigatorio
def cadastrar_chamado():
    dados = request.get_json(silent=True) or {}

    campos_obrigatorios = [
        "titulo",
        "descricao",
        "usuario_id",
        "categoria_id"
    ]

    for campo in campos_obrigatorios:
        if campo not in dados:
            return jsonify({
                "erro": f"Campo obrigatorio: {campo}"
            }), 400

    try:
        chamado_id = criar_chamado(
            dados["titulo"],
            dados["descricao"],
            dados.get("prioridade", "media"),
            int(dados["usuario_id"]),
            int(dados["categoria_id"])
        )

        return jsonify({
            "mensagem": "Chamado cadastrado com sucesso",
            "id": chamado_id
        }), 201

    except ValueError:
        return jsonify({
            "erro": "Os IDs devem ser numeros inteiros"
        }), 400

    except Exception:
        app.logger.exception("Erro ao cadastrar chamado")

        return jsonify({
            "erro": "Nao foi possivel cadastrar o chamado"
        }), 500
    
@app.route("/api/login", methods=["POST"])
def login():
    dados = request.get_json(silent=True) or {}

    email = dados.get("email")
    senha = dados.get("senha")

    if not email or not senha:
        return jsonify({
            "erro": "Email e senha sao obrigatorios"
        }), 400

    chave = os.getenv("JWT_SECRET_KEY")

    if not chave:
        return jsonify({
            "erro": "Configuracao de autenticacao ausente"
        }), 500

    try:
        usuario = buscar_usuario_por_email(email)

        if usuario is None:
            return jsonify({
                "erro": "Email ou senha incorretos"
            }), 401

        senha_correta = bcrypt.checkpw(
            senha.encode("utf-8"),
            usuario[3].encode("utf-8")
        )

        if not senha_correta:
            return jsonify({
                "erro": "Email ou senha incorretos"
            }), 401

        payload = {
            "usuario_id": usuario[0],
            "tipo": usuario[4],
            "exp": datetime.now(timezone.utc) + timedelta(hours=2)
        }

        token = jwt.encode(
            payload,
            chave,
            algorithm="HS256"
        )

        return jsonify({
            "mensagem": "Login realizado com sucesso",
            "token": token,
            "usuario": {
                "id": usuario[0],
                "nome": usuario[1],
                "email": usuario[2],
                "tipo": usuario[4]
            }
        }), 200

    except Exception:
        app.logger.exception("Erro durante o login")
        return jsonify({
            "erro": "Nao foi possivel realizar o login"
        }), 500

@app.route("/api/tickets/<int:ticket_id>", methods=["PUT"])
@token_obrigatorio
def editar_chamado(ticket_id):
    dados = request.get_json(silent=True) or {}

    campos = [
        "titulo",
        "descricao",
        "prioridade",
        "status",
        "categoria_id"
    ]

    for campo in campos:
        if campo not in dados:
            return jsonify({
                "erro": f"Campo obrigatorio: {campo}"
            }), 400

    try:
        resultado = atualizar_chamado(
            ticket_id,
            dados["titulo"],
            dados["descricao"],
            dados["prioridade"],
            dados["status"],
            int(dados["categoria_id"])
        )

        if not resultado:
            return jsonify({
                "erro": "Chamado nao encontrado"
            }), 404

        return jsonify({
            "mensagem": "Chamado atualizado com sucesso"
        }), 200

    except ValueError:
        return jsonify({
            "erro": "Categoria deve ser um numero inteiro"
        }), 400

    except Exception:
        app.logger.exception("Erro ao atualizar chamado")
        return jsonify({
            "erro": "Nao foi possivel atualizar o chamado"
        }), 500


@app.route("/api/tickets/<int:ticket_id>", methods=["DELETE"])
@token_obrigatorio
def remover_chamado(ticket_id):
    try:
        resultado = excluir_chamado(ticket_id)

        if not resultado:
            return jsonify({
                "erro": "Chamado nao encontrado"
            }), 404

        return jsonify({
            "mensagem": "Chamado excluido com sucesso"
        }), 200

    except Exception:
        app.logger.exception("Erro ao excluir chamado")
        return jsonify({
            "erro": "Nao foi possivel excluir o chamado"
        }), 500

@app.route("/api/tickets/<int:ticket_id>/comments", methods=["POST"])
@token_obrigatorio
def cadastrar_comentario(ticket_id):
    dados = request.get_json(silent=True) or {}

    if not dados.get("usuario_id") or not dados.get("mensagem"):
        return jsonify({
            "erro": "usuario_id e mensagem sao obrigatorios"
        }), 400

    try:
        # Verifica se o chamado existe
        if buscar_chamado(ticket_id) is None:
            return jsonify({
                "erro": "Chamado nao encontrado"
            }), 404

        comentario_id = criar_comentario(
            ticket_id,
            int(dados["usuario_id"]),
            dados["mensagem"]
        )

        return jsonify({
            "mensagem": "Comentario cadastrado com sucesso",
            "id": comentario_id
        }), 201

    except ValueError:
        return jsonify({
            "erro": "usuario_id deve ser um numero inteiro"
        }), 400

    except Exception:
        app.logger.exception("Erro ao cadastrar comentario")
        return jsonify({
            "erro": "Nao foi possivel cadastrar comentario"
        }), 500

@app.route("/api/tickets/<int:ticket_id>/comments", methods=["GET"])
@token_obrigatorio
def obter_comentarios(ticket_id):
    try:
        if buscar_chamado(ticket_id) is None:
            return jsonify({
                "erro": "Chamado nao encontrado"
            }), 404

        comentarios = listar_comentarios(ticket_id)

        resultado = []

        for comentario in comentarios:
            resultado.append({
                "id": comentario[0],
                "mensagem": comentario[1],
                "usuario": comentario[2],
                "tipo_usuario": comentario[3],
                "data_criacao": comentario[4]
            })

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar comentarios")
        return jsonify({
            "erro": "Nao foi possivel listar comentarios"
        }), 500

@app.route("/api/categories", methods=["GET"])
@token_obrigatorio
def obter_categorias():
    try:
        categorias = listar_categorias()

        resultado = []

        for categoria in categorias:
            resultado.append({
                "id": categoria[0],
                "nome": categoria[1],
                "descricao": categoria[2]
            })

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar categorias")
        return jsonify({
            "erro": "Nao foi possivel listar categorias"
        }), 500

@app.route("/api/users", methods=["GET"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def obter_usuarios():
    try:
        usuarios = listar_usuarios()

        resultado = []

        for usuario in usuarios:
            resultado.append({
                "id": usuario[0],
                "nome": usuario[1],
                "email": usuario[2],
                "tipo": usuario[3],
                "data_criacao": usuario[4]
            })

        return jsonify(resultado), 200

    except Exception:
        app.logger.exception("Erro ao listar usuarios")
        return jsonify({
            "erro": "Nao foi possivel listar usuarios"
        }), 500

@app.route("/api/users", methods=["POST"])
@token_obrigatorio
@tipo_obrigatorio("admin")
def cadastrar_usuario():
    dados = request.get_json(silent=True) or {}

    campos = ["nome", "email", "senha"]

    for campo in campos:
        if not dados.get(campo):
            return jsonify({
                "erro": f"Campo obrigatorio: {campo}"
            }), 400

    tipo = dados.get("tipo", "usuario")

    if tipo not in ["usuario", "tecnico", "admin"]:
        return jsonify({
            "erro": "Tipo de usuario invalido"
        }), 400

    try:
        usuario_id = criar_usuario(
            dados["nome"],
            dados["email"],
            dados["senha"],
            tipo
        )

        return jsonify({
            "mensagem": "Usuario cadastrado com sucesso",
            "id": usuario_id
        }), 201

    except Exception:
        app.logger.exception("Erro ao cadastrar usuario")
        return jsonify({
            "erro": "Nao foi possivel cadastrar usuario"
        }), 500


if __name__ == "__main__":
    app.run(debug=False)
