"""Cria o primeiro usuário administrador no banco.

Sem um admin ninguém consegue cadastrar usuários, porque a rota
POST /api/users exige um token de admin.

Uso (com o .env apontando para o banco certo, local ou Render):

    python criar_admin.py --nome "Administrador" --email admin@exemplo.com

A senha é pedida no terminal: não aparece na tela nem fica no histórico.
"""

import argparse
import getpass
import sys

from db import buscar_usuario_por_email, criar_usuario


def main():
    parser = argparse.ArgumentParser(description="Cria um usuário administrador.")
    parser.add_argument("--nome", required=True, help="Nome do administrador")
    parser.add_argument("--email", required=True, help="E-mail usado no login")
    args = parser.parse_args()

    if buscar_usuario_por_email(args.email):
        print("Já existe um usuário com esse e-mail. Nada foi alterado.")
        sys.exit(1)

    senha = getpass.getpass("Senha do administrador: ")
    if len(senha) < 8:
        print("A senha precisa ter pelo menos 8 caracteres.")
        sys.exit(1)

    if senha != getpass.getpass("Repita a senha: "):
        print("As senhas não conferem.")
        sys.exit(1)

    usuario_id = criar_usuario(args.nome, args.email, senha, "admin")
    print(f"Administrador criado com id {usuario_id}. Já é possível fazer login em POST /api/login.")


if __name__ == "__main__":
    main()
