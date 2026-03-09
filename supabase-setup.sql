-- =============================================
-- BRIQUE PRO — Script SQL para Supabase
-- Execute este SQL no SQL Editor do Supabase
-- =============================================

-- TABELA: produtos (compras)
CREATE TABLE IF NOT EXISTS produtos (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nome          TEXT NOT NULL,
  categoria     TEXT NOT NULL,
  data_compra   DATE NOT NULL,
  valor_pago    NUMERIC(10,2) DEFAULT 0,
  custo_busca   NUMERIC(10,2) DEFAULT 0,
  custo_reparo  NUMERIC(10,2) DEFAULT 0,
  reparo_desc   TEXT,
  obs           TEXT,
  status        TEXT DEFAULT 'disponivel' CHECK (status IN ('disponivel','vendido')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA: vendas
CREATE TABLE IF NOT EXISTS vendas (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id     UUID REFERENCES produtos(id) ON DELETE CASCADE,
  data_venda     DATE NOT NULL,
  valor_venda    NUMERIC(10,2) DEFAULT 0,
  taxa_entrega   NUMERIC(10,2) DEFAULT 0,
  custo_entrega  NUMERIC(10,2) DEFAULT 0,
  entregador     TEXT,
  obs            TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ÍNDICES para performance
CREATE INDEX IF NOT EXISTS idx_produtos_status     ON produtos(status);
CREATE INDEX IF NOT EXISTS idx_produtos_categoria  ON produtos(categoria);
CREATE INDEX IF NOT EXISTS idx_produtos_data       ON produtos(data_compra);
CREATE INDEX IF NOT EXISTS idx_vendas_produto_id   ON vendas(produto_id);
CREATE INDEX IF NOT EXISTS idx_vendas_data         ON vendas(data_venda);

-- TRIGGER para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_produtos_updated_at
  BEFORE UPDATE ON produtos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_vendas_updated_at
  BEFORE UPDATE ON vendas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS (Row Level Security) — acesso público para este sistema
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas   ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso total produtos" ON produtos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acesso total vendas"   ON vendas   FOR ALL USING (true) WITH CHECK (true);
