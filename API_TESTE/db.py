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
                c.data_criacao
            FROM chamados c
            WHERE c.id = %s
        """, (chamado_id,))

        return cursor.fetchone()

    finally:
        cursor.close()
        conexao.close()


def atualizar_chamado(
    chamado_id, titulo, descricao, prioridade, status, categoria_id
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
                categoria_id = %s
            WHERE id = %s
            RETURNING id
        """, (
            titulo, descricao, prioridade,
            status, categoria_id, chamado_id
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