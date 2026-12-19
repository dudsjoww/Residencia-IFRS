"""Cadastra chamados de teste no banco LOCAL, para a apresentação.

Cria 3 usuários de demonstração (2 solicitantes e 1 técnico) e 10 chamados
variados: todas as prioridades e status, com comentários, tarefas (uma delas
atrasada), histórico e um chamado cancelado com motivo.

Uso (com o .env apontando para o banco local, porta 9237):

    python popular_demo.py

Pode rodar de novo sem medo: o que já existe (e-mail ou título igual) é
pulado. Por segurança, o script se recusa a rodar contra o banco do Render.

Os usuários de demonstração entram com a senha definida em SENHA_DEMO abaixo.
"""

import os
import sys

from db import (
    atualizar_chamado,
    atualizar_tarefa,
    buscar_usuario_por_email,
    cancelar_chamado,
    consultar,
    criar_chamado,
    criar_comentario,
    criar_tarefa,
    criar_usuario,
    executar,
    listar_categorias,
    listar_locais,
)
from datetime import date, timedelta

SENHA_DEMO = "demo12345"

USUARIOS_DEMO = [
    # chave, nome, email, tipo
    ("maria", "Maria Souza", "maria@teste.com", "usuario"),
    ("carlos", "Carlos Lima", "carlos@teste.com", "usuario"),
    ("rita", "Rita Alves", "rita@teste.com", "tecnico"),
]

# Técnico que já existe no banco local (usado nos chamados em atendimento).
EMAIL_TECNICO_EXISTENTE = "localhost@teste.com"

# Cada chamado: quem abriu, o que aconteceu e como terminou.
#   dias: há quantos dias foi aberto
#   tecnico: "joao" (técnico já cadastrado) ou "rita"
#   fluxo: status por onde o chamado passou depois de aberto
#   tarefas: (descrição, prazo em dias a partir de hoje, status)
#   comentarios: (quem comenta, mensagem)
CHAMADOS = [
    {
        "titulo": "Lâmpadas queimadas no corredor do bloco A",
        "descricao": "Três lâmpadas do corredor do segundo andar não acendem desde segunda-feira. À noite o corredor fica escuro.",
        "prioridade": "media", "categoria": "Elétrica", "local": "Bloco A",
        "solicitante": "maria", "dias": 2, "tecnico": "joao",
        "fluxo": ["em_andamento"],
        "tarefas": [
            ("Comprar 3 lâmpadas LED", -1, "concluida"),
            ("Trocar as lâmpadas do corredor", 1, "em_andamento"),
        ],
        "comentarios": [("joao", "Já comprei as lâmpadas. Troco amanhã cedo, antes das aulas.")],
    },
    {
        "titulo": "Vazamento embaixo da pia do banheiro",
        "descricao": "Está escorrendo água embaixo da pia do banheiro masculino. O chão está molhado e escorregadio.",
        "prioridade": "urgente", "categoria": "Hidráulica", "local": "Bloco B",
        "solicitante": "carlos", "dias": 1, "tecnico": None,
        "fluxo": [],
        "tarefas": [],
        "comentarios": [("carlos", "Coloquei um cone de sinalização na frente para ninguém escorregar.")],
    },
    {
        "titulo": "Ar-condicionado do auditório não gela",
        "descricao": "O ar liga e faz barulho, mas o auditório continua quente. Tem evento marcado para a próxima semana.",
        "prioridade": "alta", "categoria": "Climatização", "local": "Auditório",
        "solicitante": "carlos", "dias": 4, "tecnico": "rita",
        "fluxo": ["em_andamento"],
        "tarefas": [
            ("Verificar o gás do ar-condicionado", -2, "pendente"),
            ("Limpar os filtros", 2, "pendente"),
        ],
        "comentarios": [
            ("rita", "Pode ser falta de gás. Vou medir a pressão assim que o auditório estiver livre."),
            ("maria", "O auditório está livre amanhã de manhã."),
        ],
    },
    {
        "titulo": "Porta da sala 204 emperrada",
        "descricao": "A porta não fecha direito e raspa no chão. Precisa de um empurrão para trancar.",
        "prioridade": "baixa", "categoria": "Estrutura", "local": "Bloco A",
        "solicitante": "maria", "dias": 3, "tecnico": None,
        "fluxo": [], "tarefas": [], "comentarios": [],
    },
    {
        "titulo": "Torneira da cozinha pingando",
        "descricao": "A torneira da pia grande pinga o dia todo, mesmo bem fechada.",
        "prioridade": "baixa", "categoria": "Hidráulica", "local": "Cozinha",
        "solicitante": "maria", "dias": 8, "tecnico": "joao",
        "fluxo": ["em_andamento", "resolvido"],
        "tarefas": [("Trocar o vedante da torneira", -5, "concluida")],
        "comentarios": [("joao", "Troquei o vedante. Pode confirmar se parou de pingar?")],
    },
    {
        "titulo": "Tomada soltando faísca na cozinha",
        "descricao": "Ao ligar a cafeteira na tomada perto da geladeira saiu faísca e cheiro de queimado.",
        "prioridade": "urgente", "categoria": "Elétrica", "local": "Cozinha",
        "solicitante": "carlos", "dias": 1, "tecnico": "rita",
        "fluxo": ["em_andamento"],
        "tarefas": [
            ("Desligar o disjuntor da tomada", 0, "concluida"),
            ("Substituir a tomada e o fio", 0, "em_andamento"),
        ],
        "comentarios": [("rita", "Disjuntor desligado. Ninguém use essa tomada até eu trocar.")],
    },
    {
        "titulo": "Goteira no telhado do pátio",
        "descricao": "Quando chove, entra água perto do bebedouro do pátio e forma uma poça grande.",
        "prioridade": "alta", "categoria": "Estrutura", "local": "Área externa",
        "solicitante": "maria", "dias": 5, "tecnico": None,
        "fluxo": [], "tarefas": [], "comentarios": [],
    },
    {
        "titulo": "Interruptor solto na recepção",
        "descricao": "O interruptor da recepção está saindo da parede e dá para ver os fios.",
        "prioridade": "media", "categoria": "Elétrica", "local": "Bloco B",
        "solicitante": "carlos", "dias": 12, "tecnico": "joao",
        "fluxo": ["em_andamento", "resolvido", "fechado"],
        "tarefas": [("Fixar o interruptor e isolar os fios", -9, "concluida")],
        "comentarios": [
            ("joao", "Fixei o interruptor com bucha nova."),
            ("carlos", "Ficou ótimo, obrigado!"),
        ],
    },
    {
        "titulo": "Vazamento no banheiro (duplicado)",
        "descricao": "Abri sem querer um segundo chamado do mesmo vazamento do banheiro do bloco B.",
        "prioridade": "media", "categoria": "Hidráulica", "local": "Bloco B",
        "solicitante": "carlos", "dias": 6, "tecnico": None,
        "fluxo": [], "tarefas": [], "comentarios": [],
        "cancelar": "Duplicado: o problema já está no chamado do vazamento embaixo da pia.",
    },
    {
        "titulo": "Projetor do auditório sem imagem",
        "descricao": "O projetor liga a luz, mas não aparece imagem do computador. Já testei outro cabo HDMI.",
        "prioridade": "media", "categoria": "Outros", "local": "Auditório",
        "solicitante": "maria", "dias": 0, "tecnico": None,
        "fluxo": [], "tarefas": [],
        "comentarios": [("maria", "A palestra de quinta-feira usa o projetor.")],
    },
]


def id_do(lista, nome):
    for item in lista:
        if item[1] == nome:
            return item[0]
    raise SystemExit(f"Não encontrei '{nome}' no banco. O estrutura_postgres.sql foi aplicado?")


def main():
    url = os.getenv("DATABASE_URL", "")
    if "render.com" in url or "sslmode" in url:
        print("O .env aponta para o banco do Render. Este script é só para o banco local.")
        sys.exit(1)

    # ---- usuários ----
    ids = {}
    for chave, nome, email, tipo in USUARIOS_DEMO:
        existente = buscar_usuario_por_email(email)
        if existente:
            ids[chave] = existente[0]
        else:
            ids[chave] = criar_usuario(nome, email, SENHA_DEMO, tipo)
            print(f"Usuário criado: {nome} ({tipo})")

    tecnico = buscar_usuario_por_email(EMAIL_TECNICO_EXISTENTE)
    if not tecnico:
        sys.exit(f"Não achei o técnico {EMAIL_TECNICO_EXISTENTE} no banco local.")
    ids["joao"] = tecnico[0]

    categorias = listar_categorias()
    locais = listar_locais()
    criados = 0

    for c in CHAMADOS:
        if consultar("SELECT 1 FROM chamados WHERE titulo = %s", (c["titulo"],), um=True):
            print(f"Já existe, pulando: {c['titulo']}")
            continue

        solicitante = ids[c["solicitante"]]
        tecnico_id = ids[c["tecnico"]] if c["tecnico"] else None
        chamado_id = criar_chamado(
            c["titulo"], c["descricao"], c["prioridade"], solicitante,
            id_do(categorias, c["categoria"]), id_do(locais, c["local"]),
        )

        # Percorre o fluxo de status como a API faria (cada passo vai ao histórico).
        status = "aberto"
        for proximo in c["fluxo"]:
            atualizar_chamado(
                chamado_id, c["titulo"], c["descricao"], c["prioridade"], proximo,
                id_do(categorias, c["categoria"]), tecnico_id, id_do(locais, c["local"]),
                historico=(tecnico_id, status, None),
            )
            status = proximo

        if c.get("cancelar"):
            cancelar_chamado(chamado_id, solicitante, status, c["cancelar"])

        for descricao, dias_prazo, situacao in c["tarefas"]:
            tarefa_id = criar_tarefa(
                chamado_id, descricao, tecnico_id, date.today() + timedelta(days=dias_prazo)
            )
            if situacao != "pendente":
                atualizar_tarefa(
                    tarefa_id, descricao, tecnico_id,
                    date.today() + timedelta(days=dias_prazo), situacao,
                )

        for quem, mensagem in c["comentarios"]:
            criar_comentario(chamado_id, ids[quem], mensagem)

        # Datas realistas: o chamado "envelhece" e cada passo do histórico vem
        # um dia depois do anterior, sem passar de agora.
        executar(
            "UPDATE chamados SET data_criacao = NOW() - make_interval(days => %s) "
            "WHERE id = %s RETURNING id",
            (c["dias"], chamado_id),
        )
        passos = consultar(
            "SELECT id FROM historico_chamados WHERE chamado_id = %s ORDER BY id", (chamado_id,)
        )
        for posicao, (historico_id,) in enumerate(passos):
            executar(
                "UPDATE historico_chamados "
                "SET data_criacao = LEAST(NOW(), NOW() - make_interval(days => %s) "
                "+ make_interval(days => %s)) WHERE id = %s RETURNING id",
                (c["dias"], posicao, historico_id),
            )
        executar(
            "UPDATE comentarios SET data_criacao = LEAST(NOW(), NOW() - make_interval(days => %s) "
            "+ make_interval(hours => 5)) WHERE chamado_id = %s RETURNING chamado_id",
            (c["dias"], chamado_id),
        )

        criados += 1
        print(f"Chamado {chamado_id}: {c['titulo']} [{c['prioridade']}, {status if not c.get('cancelar') else 'cancelado'}]")

    print(f"\n{criados} chamado(s) criado(s).")
    if any(True for _ in USUARIOS_DEMO):
        print(f"Usuários de demonstração (maria@, carlos@, rita@teste.com) entram com a senha do script (SENHA_DEMO).")


if __name__ == "__main__":
    main()
