CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    tipo VARCHAR(20) NOT NULL DEFAULT 'usuario'
        CHECK (tipo IN ('usuario', 'tecnico', 'admin')),
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(80) NOT NULL UNIQUE,
    descricao TEXT
);

CREATE TABLE IF NOT EXISTS locais (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL UNIQUE,
    descricao TEXT
);

CREATE TABLE IF NOT EXISTS chamados (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    descricao TEXT NOT NULL,
    prioridade VARCHAR(20) NOT NULL DEFAULT 'media'
        CHECK (prioridade IN ('baixa', 'media', 'alta', 'urgente')),
    status VARCHAR(20) NOT NULL DEFAULT 'aberto'
        CHECK (status IN ('aberto', 'em_andamento', 'resolvido', 'fechado', 'cancelado')),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    tecnico_id INTEGER REFERENCES usuarios(id),
    categoria_id INTEGER NOT NULL REFERENCES categorias(id),
    local_id INTEGER REFERENCES locais(id),
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Banco criado antes do campo Local e do cancelamento: os comandos abaixo
-- só acrescentam o que falta e não apagam nenhum chamado.
ALTER TABLE chamados
    ADD COLUMN IF NOT EXISTS local_id INTEGER REFERENCES locais(id);

ALTER TABLE chamados DROP CONSTRAINT IF EXISTS chamados_status_check;
ALTER TABLE chamados ADD CONSTRAINT chamados_status_check
    CHECK (status IN ('aberto', 'em_andamento', 'resolvido', 'fechado', 'cancelado'));

-- Histórico de status: cada mudança, inclusive o cancelamento (exclusão
-- lógica), fica registrada com quem fez, quando e o motivo.
CREATE TABLE IF NOT EXISTS historico_chamados (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chamado_id INTEGER NOT NULL REFERENCES chamados(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    status_anterior VARCHAR(20),
    status_novo VARCHAR(20) NOT NULL,
    motivo TEXT,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS comentarios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chamado_id INTEGER NOT NULL REFERENCES chamados(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    mensagem TEXT NOT NULL,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tarefas (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chamado_id INTEGER NOT NULL REFERENCES chamados(id) ON DELETE CASCADE,
    descricao VARCHAR(200) NOT NULL,
    responsavel_id INTEGER REFERENCES usuarios(id),
    prazo DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pendente'
        CHECK (status IN ('pendente', 'em_andamento', 'concluida')),
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chamados_usuario
    ON chamados(usuario_id);

CREATE INDEX IF NOT EXISTS idx_chamados_categoria
    ON chamados(categoria_id);

CREATE INDEX IF NOT EXISTS idx_chamados_local
    ON chamados(local_id);

CREATE INDEX IF NOT EXISTS idx_historico_chamado
    ON historico_chamados(chamado_id);

CREATE INDEX IF NOT EXISTS idx_comentarios_chamado
    ON comentarios(chamado_id);

CREATE INDEX IF NOT EXISTS idx_tarefas_chamado
    ON tarefas(chamado_id);

CREATE INDEX IF NOT EXISTS idx_tarefas_responsavel
    ON tarefas(responsavel_id);

-- Categorias de manutenção predial
INSERT INTO categorias (nome, descricao)
VALUES
    ('Elétrica', 'Lâmpadas, tomadas, interruptores e quadros de energia'),
    ('Hidráulica', 'Vazamentos, torneiras, descargas e encanamento'),
    ('Climatização', 'Ar-condicionado, ventiladores e exaustores'),
    ('Estrutura', 'Portas, janelas, paredes, pisos e telhados'),
    ('Outros', 'Problemas não classificados nas demais categorias')
ON CONFLICT (nome) DO NOTHING;

-- Locais de exemplo (bloco, sala, área comum). Ajuste para o seu prédio.
INSERT INTO locais (nome, descricao)
VALUES
    ('Bloco A', 'Corredores, salas e banheiros do bloco A'),
    ('Bloco B', 'Corredores, salas e banheiros do bloco B'),
    ('Auditório', 'Auditório principal'),
    ('Cozinha', 'Cozinha e refeitório'),
    ('Área externa', 'Pátio, estacionamento e jardins')
ON CONFLICT (nome) DO NOTHING;
