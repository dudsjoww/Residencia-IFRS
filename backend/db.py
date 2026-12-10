import os
import psycopg2
import bcrypt

from dotenv import load_dotenv

load_dotenv()

def buscar_usuario_por_email(email):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT id, nome, email, senha_hash, tipo
            FROM usuarios
            WHERE email = %s
        """, (email,))

        return cursor.fetchone()

    finally:
        cursor.close()
        conexao.close()

def conectar():
    database_url = os.getenv("DATABASE_URL")

    if database_url:
        conexao = psycopg2.connect(database_url)
    else:
        conexao = psycopg2.connect(
            host=os.getenv("DB_HOST"),
            port=os.getenv("DB_PORT"),
            database=os.getenv("DB_NAME"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD")
        )

    return conexao

def criar_usuario(nome, email, senha, tipo):

    conexao = conectar()
    cursor = conexao.cursor()

    senha_hash = bcrypt.hashpw(
        senha.encode("utf-8"),
        bcrypt.gensalt()
    ).decode("utf-8")

    try:
        cursor.execute("""
            INSERT INTO usuarios (nome, email, senha_hash, tipo)
            VALUES (%s, %s, %s, %s)
            RETURNING id
        """, (nome, email, senha_hash, tipo))

        usuario_id = cursor.fetchone()[0]

        conexao.commit()

        return usuario_id

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()
    
def listar_usuarios():
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT id, nome, email, tipo, data_criacao
            FROM usuarios
            ORDER BY id
        """)

        usuarios = cursor.fetchall()
        return usuarios

    finally:
        cursor.close()
        conexao.close()
def atualizar_usuario(usuario_id, nome, email, tipo):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            UPDATE usuarios
            SET nome = %s,
                email = %s,
                tipo = %s
            WHERE id = %s
            RETURNING id
        """, (nome, email, tipo, usuario_id))

        resultado = cursor.fetchone()
        conexao.commit()

        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


def excluir_usuario(usuario_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            DELETE FROM usuarios
            WHERE id = %s
            RETURNING id
        """, (usuario_id,))

        resultado = cursor.fetchone()
        conexao.commit()

        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()
def criar_categoria(nome, descricao):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            INSERT INTO categorias (nome, descricao)
            VALUES (%s, %s)
            RETURNING id
        """, (nome, descricao))

        categoria_id = cursor.fetchone()[0]
        conexao.commit()
        return categoria_id

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


def listar_categorias():
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT id, nome, descricao
            FROM categorias
            ORDER BY id
        """)

        return cursor.fetchall()

    finally:
        cursor.close()
        conexao.close()


def atualizar_categoria(categoria_id, nome, descricao):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            UPDATE categorias
            SET nome = %s, descricao = %s
            WHERE id = %s
            RETURNING id
        """, (nome, descricao, categoria_id))

        resultado = cursor.fetchone()
        conexao.commit()
        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


def excluir_categoria(categoria_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            DELETE FROM categorias
            WHERE id = %s
            RETURNING id
        """, (categoria_id,))

        resultado = cursor.fetchone()
        conexao.commit()
        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()
def criar_chamado(titulo, descricao, prioridade, usuario_id, categoria_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            INSERT INTO chamados (
                titulo, descricao, prioridade, usuario_id, categoria_id
            )
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
        """, (titulo, descricao, prioridade, usuario_id, categoria_id))

        chamado_id = cursor.fetchone()[0]
        conexao.commit()
        return chamado_id

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


def listar_chamados():
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT
                c.id,
                c.titulo,
                c.descricao,
                c.prioridade,
                c.status,
                u.nome,
                cat.nome,
                c.data_criacao
            FROM chamados c
            JOIN usuarios u ON c.usuario_id = u.id
            JOIN categorias cat ON c.categoria_id = cat.id
            ORDER BY c.id DESC
        """)

        return cursor.fetchall()

    finally:
        cursor.close()
        conexao.close()


def buscar_chamado(chamado_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT
                c.id,
                c.titulo,
                c.descricao,
                c.prioridade,
                c.status,
                c.usuario_id,
                c.tecnico_id,
                c.categoria_id,
                c.data_criacao,
                u.nome,
                t.nome,
                cat.nome
            FROM chamados c
            JOIN usuarios u ON u.id = c.usuario_id
            LEFT JOIN usuarios t ON t.id = c.tecnico_id
            JOIN categorias cat ON cat.id = c.categoria_id
            WHERE c.id = %s
        """, (chamado_id,))

        return cursor.fetchone()

    finally:
        cursor.close()
        conexao.close()


def atualizar_chamado(
    chamado_id, titulo, descricao, prioridade, status, categoria_id,
    tecnico_id=None
):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            UPDATE chamados
            SET titulo = %s,
                descricao = %s,
                prioridade = %s,
                status = %s,
                categoria_id = %s,
                tecnico_id = %s
            WHERE id = %s
            RETURNING id
        """, (
            titulo, descricao, prioridade,
            status, categoria_id, tecnico_id, chamado_id
        ))

        resultado = cursor.fetchone()
        conexao.commit()
        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


def excluir_chamado(chamado_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            DELETE FROM chamados
            WHERE id = %s
            RETURNING id
        """, (chamado_id,))

        resultado = cursor.fetchone()
        conexao.commit()
        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()
def criar_comentario(chamado_id, usuario_id, mensagem):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            INSERT INTO comentarios (
                chamado_id, usuario_id, mensagem
            )
            VALUES (%s, %s, %s)
            RETURNING id
        """, (chamado_id, usuario_id, mensagem))

        comentario_id = cursor.fetchone()[0]
        conexao.commit()
        return comentario_id

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()

def listar_comentarios(chamado_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            SELECT
                c.id,
                c.mensagem,
                u.nome,
                u.tipo,
                c.data_criacao
            FROM comentarios c
            JOIN usuarios u ON c.usuario_id = u.id
            WHERE c.chamado_id = %s
            ORDER BY c.data_criacao ASC
        """, (chamado_id,))

        return cursor.fetchall()

    finally:
        cursor.close()
        conexao.close()

def excluir_comentario(comentario_id):
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute("""
            DELETE FROM comentarios
            WHERE id = %s
            RETURNING id
        """, (comentario_id,))

        resultado = cursor.fetchone()
        conexao.commit()
        return resultado is not None

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


# ---------------------------------------------------------------------------
# Funções auxiliares: abrem a conexão, rodam um SQL e fecham tudo no final.
# ---------------------------------------------------------------------------

def consultar(sql, parametros=(), um=False):
    """Roda um SELECT. Devolve uma linha (um=True) ou a lista de linhas."""
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute(sql, parametros)
        return cursor.fetchone() if um else cursor.fetchall()

    finally:
        cursor.close()
        conexao.close()


def executar(sql, parametros=()):
    """Roda um INSERT, UPDATE ou DELETE com RETURNING e confirma (commit)."""
    conexao = conectar()
    cursor = conexao.cursor()

    try:
        cursor.execute(sql, parametros)
        resultado = cursor.fetchone()
        conexao.commit()
        return resultado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


# ---------------------------------------------------------------------------
# Apoio às regras dos chamados
# ---------------------------------------------------------------------------

def buscar_usuario(usuario_id):
    return consultar("""
        SELECT id, nome, tipo
        FROM usuarios
        WHERE id = %s
    """, (usuario_id,), um=True)


def listar_tecnicos():
    return consultar("""
        SELECT id, nome, tipo
        FROM usuarios
        WHERE tipo IN ('tecnico', 'admin')
        ORDER BY nome
    """)


def contar_comentarios(chamado_id):
    return consultar("""
        SELECT COUNT(*)
        FROM comentarios
        WHERE chamado_id = %s
    """, (chamado_id,), um=True)[0]


def contar_tarefas_pendentes(chamado_id):
    return consultar("""
        SELECT COUNT(*)
        FROM tarefas
        WHERE chamado_id = %s
          AND status <> 'concluida'
    """, (chamado_id,), um=True)[0]


# ---------------------------------------------------------------------------
# Tarefas (CRUD)
# ---------------------------------------------------------------------------

# Colunas devolvidas para cada tarefa, sempre nesta ordem:
# 0 id, 1 chamado_id, 2 titulo do chamado, 3 descricao, 4 responsavel_id,
# 5 nome do responsavel, 6 prazo, 7 status, 8 data_criacao, 9 atrasada
SELECT_TAREFA = """
    SELECT
        t.id,
        t.chamado_id,
        c.titulo,
        t.descricao,
        t.responsavel_id,
        u.nome,
        t.prazo,
        t.status,
        t.data_criacao,
        (t.status <> 'concluida' AND t.prazo < CURRENT_DATE) AS atrasada
    FROM tarefas t
    JOIN chamados c ON c.id = t.chamado_id
    LEFT JOIN usuarios u ON u.id = t.responsavel_id
"""


def criar_tarefa(chamado_id, descricao, responsavel_id, prazo):
    return executar("""
        INSERT INTO tarefas (chamado_id, descricao, responsavel_id, prazo)
        VALUES (%s, %s, %s, %s)
        RETURNING id
    """, (chamado_id, descricao, responsavel_id, prazo))[0]


def buscar_tarefa(tarefa_id):
    return consultar(
        SELECT_TAREFA + " WHERE t.id = %s",
        (tarefa_id,),
        um=True
    )


def listar_tarefas(chamado_id=None, responsavel_id=None, status=None,
                   somente_atrasadas=False):
    # Monta o WHERE só com os filtros informados.
    condicoes = []
    parametros = []

    if chamado_id is not None:
        condicoes.append("t.chamado_id = %s")
        parametros.append(chamado_id)

    if responsavel_id is not None:
        condicoes.append("t.responsavel_id = %s")
        parametros.append(responsavel_id)

    if status is not None:
        condicoes.append("t.status = %s")
        parametros.append(status)

    if somente_atrasadas:
        condicoes.append("t.status <> 'concluida' AND t.prazo < CURRENT_DATE")

    sql = SELECT_TAREFA

    if condicoes:
        sql += " WHERE " + " AND ".join(condicoes)

    sql += " ORDER BY t.prazo, t.id"

    return consultar(sql, tuple(parametros))


def atualizar_tarefa(tarefa_id, descricao, responsavel_id, prazo, status):
    resultado = executar("""
        UPDATE tarefas
        SET descricao = %s,
            responsavel_id = %s,
            prazo = %s,
            status = %s
        WHERE id = %s
        RETURNING id
    """, (descricao, responsavel_id, prazo, status, tarefa_id))

    return resultado is not None


def excluir_tarefa(tarefa_id):
    resultado = executar("""
        DELETE FROM tarefas
        WHERE id = %s
        RETURNING id
    """, (tarefa_id,))

    return resultado is not None


# ---------------------------------------------------------------------------
# Relatórios (consultas SQL com GROUP BY, JOIN e subconsultas)
# ---------------------------------------------------------------------------

def relatorio_chamados_por_status():
    return consultar("""
        SELECT status, COUNT(*)
        FROM chamados
        GROUP BY status
        ORDER BY status
    """)


def relatorio_chamados_por_prioridade():
    return consultar("""
        SELECT prioridade, COUNT(*)
        FROM chamados
        GROUP BY prioridade
        ORDER BY prioridade
    """)


def relatorio_chamados_por_categoria():
    # LEFT JOIN para mostrar também as categorias sem nenhum chamado.
    return consultar("""
        SELECT cat.nome, COUNT(c.id)
        FROM categorias cat
        LEFT JOIN chamados c ON c.categoria_id = cat.id
        GROUP BY cat.id, cat.nome
        ORDER BY cat.id
    """)


def relatorio_tarefas_por_status():
    return consultar("""
        SELECT status, COUNT(*)
        FROM tarefas
        GROUP BY status
        ORDER BY status
    """)


def relatorio_carga_por_tecnico():
    return consultar("""
        SELECT
            u.id,
            u.nome,
            (SELECT COUNT(*) FROM chamados c
              WHERE c.tecnico_id = u.id
                AND c.status = 'em_andamento') AS chamados_em_andamento,
            (SELECT COUNT(*) FROM tarefas t
              WHERE t.responsavel_id = u.id
                AND t.status <> 'concluida') AS tarefas_abertas,
            (SELECT COUNT(*) FROM tarefas t
              WHERE t.responsavel_id = u.id
                AND t.status <> 'concluida'
                AND t.prazo < CURRENT_DATE) AS tarefas_atrasadas
        FROM usuarios u
        WHERE u.tipo IN ('tecnico', 'admin')
        ORDER BY u.nome
    """)
