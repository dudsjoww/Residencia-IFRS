"""Preparação dos testes da API.

Os testes usam um banco SEPARADO (por padrão `chamados_teste`, no banco local
do projeto, porta 9237). Antes de cada teste as tabelas são apagadas e criadas
de novo com o estrutura_postgres.sql, então nenhum dado de desenvolvimento é
tocado. Para usar outro banco, defina TEST_DATABASE_URL (o nome do banco
precisa conter "test").
"""

import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

PASTA_BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PASTA_BACKEND))

URL_TESTE = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql://chamados_app@localhost:9237/chamados_teste"
)

# Trava de segurança: nunca recriar as tabelas de um banco "de verdade".
if "test" not in URL_TESTE.rsplit("/", 1)[-1].lower():
    raise RuntimeError("TEST_DATABASE_URL precisa apontar para um banco de teste")

# Precisa vir antes de importar o app: o load_dotenv() não sobrescreve
# variáveis que já existem, então a API usa o banco de teste.
os.environ["DATABASE_URL"] = URL_TESTE
os.environ.setdefault("JWT_SECRET_KEY", "chave-usada-apenas-nos-testes-automatizados-0123456789")

import bcrypt  # noqa: E402
import jwt  # noqa: E402
import psycopg2  # noqa: E402

import app as modulo_app  # noqa: E402

SENHA_PADRAO = "senha-de-teste-123"

USUARIOS = [
    # chave, nome, email, tipo
    ("admin", "Ana Admin", "ana@teste.com", "admin"),
    ("tecnico", "João Técnico", "joao@teste.com", "tecnico"),
    ("tecnico2", "Rita Técnica", "rita@teste.com", "tecnico"),
    ("maria", "Maria Solicitante", "maria@teste.com", "usuario"),
    ("carlos", "Carlos Solicitante", "carlos@teste.com", "usuario"),
]


@pytest.fixture(scope="session")
def senha_hash():
    # O bcrypt é lento de propósito: calcula uma vez só para todos os testes.
    return bcrypt.hashpw(SENHA_PADRAO.encode(), bcrypt.gensalt(4)).decode()


@pytest.fixture(scope="session")
def estrutura_sql():
    return (PASTA_BACKEND / "estrutura_postgres.sql").read_text(encoding="utf-8")


@pytest.fixture
def usuarios(senha_hash, estrutura_sql):
    """Recria o banco de teste e cadastra os usuários. Devolve {chave: id}."""
    try:
        conexao = psycopg2.connect(URL_TESTE)
    except psycopg2.OperationalError as e:
        pytest.skip(f"Banco de teste indisponível ({URL_TESTE}): {e}")

    try:
        with conexao, conexao.cursor() as cursor:
            cursor.execute(
                "DROP TABLE IF EXISTS historico_chamados, tarefas, comentarios, "
                "chamados, locais, categorias, usuarios CASCADE"
            )
            cursor.execute(estrutura_sql)

            ids = {}
            for chave, nome, email, tipo in USUARIOS:
                cursor.execute(
                    "INSERT INTO usuarios (nome, email, senha_hash, tipo) "
                    "VALUES (%s, %s, %s, %s) RETURNING id",
                    (nome, email, senha_hash, tipo),
                )
                ids[chave] = cursor.fetchone()[0]
    finally:
        conexao.close()

    return ids


class Cliente:
    """Atalho para chamar a API como um dos usuários de teste."""

    def __init__(self, flask_client, ids):
        self.http = flask_client
        self.ids = ids
        self.tipos = {chave: tipo for chave, _, _, tipo in USUARIOS}

    def token(self, quem):
        payload = {
            "usuario_id": self.ids[quem],
            "tipo": self.tipos[quem],
            "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        }
        return jwt.encode(payload, os.environ["JWT_SECRET_KEY"], algorithm="HS256")

    def _chamar(self, metodo, rota, quem=None, json=None, query=None):
        headers = {"Authorization": f"Bearer {self.token(quem)}"} if quem else {}
        return self.http.open(rota, method=metodo, json=json, headers=headers, query_string=query)

    def get(self, rota, quem=None, query=None):
        return self._chamar("GET", rota, quem, query=query)

    def post(self, rota, json, quem=None):
        return self._chamar("POST", rota, quem, json)

    def put(self, rota, json, quem=None):
        return self._chamar("PUT", rota, quem, json)

    def delete(self, rota, quem=None):
        return self._chamar("DELETE", rota, quem)

    # Atalhos usados em vários testes
    def novo_chamado(self, quem="maria", **dados):
        corpo = {
            "titulo": "Lâmpada queimada",
            "descricao": "Corredor do bloco A",
            "categoria_id": 1,
            "local_id": 1,
        }
        corpo.update(dados)
        resposta = self.post("/api/tickets", corpo, quem)
        assert resposta.status_code == 201, resposta.get_json()
        return resposta.get_json()["id"]

    def mudar_status(self, chamado_id, status, quem="tecnico"):
        return self.put(f"/api/tickets/{chamado_id}", {"status": status}, quem)

    def nova_tarefa(self, chamado_id, quem="tecnico", **dados):
        corpo = {"descricao": "Comprar material", "prazo": "2030-01-10"}
        corpo.update(dados)
        return self.post(f"/api/tickets/{chamado_id}/tasks", corpo, quem)


@pytest.fixture
def api(usuarios):
    modulo_app.app.config["TESTING"] = True
    with modulo_app.app.test_client() as flask_client:
        yield Cliente(flask_client, usuarios)
