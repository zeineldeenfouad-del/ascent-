-- Phase 3 Ascent Commerce & Database Extension Schema (PostgreSQL 15+)
-- Covers P3-02, P3-06, P3-07, P3-08, P3-09, P3-12, P3-13, P3-14.
-- Idempotent and forward-only; never mutates Medusa core tables directly.

-- 0. Migration tracking table
CREATE TABLE IF NOT EXISTS ascent_schema_migrations (
  version TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  checksum TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION ascent_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Enforce single active exchange rate & add updated_at audit columns on Phase 1 tables
CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_exchange_rates_single_active
  ON ascent_exchange_rates (base_currency, quote_currency)
  WHERE is_active = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_garment_templates_product_version
  ON ascent_garment_templates (medusa_product_id, version);

ALTER TABLE ascent_design_projects
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT 'Untitled Design',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_ascent_design_projects_owner'
  ) THEN
    ALTER TABLE ascent_design_projects
      ADD CONSTRAINT chk_ascent_design_projects_owner
      CHECK (customer_id IS NOT NULL OR guest_token IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_ascent_design_projects_status'
  ) THEN
    ALTER TABLE ascent_design_projects
      ADD CONSTRAINT chk_ascent_design_projects_status
      CHECK (status IN ('draft', 'in_cart', 'ordered', 'archived'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ascent_design_projects_product_variant
  ON ascent_design_projects (medusa_product_id, medusa_variant_id);

CREATE INDEX IF NOT EXISTS idx_ascent_design_projects_updated
  ON ascent_design_projects (updated_at DESC);

-- 2. Customer Delivery Addresses (P3-06: Iraq governorates & verified phones)
CREATE TABLE IF NOT EXISTS ascent_customer_addresses (
  id UUID PRIMARY KEY,
  customer_id TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'IQ' CHECK (char_length(country_code) = 2),
  governorate_code TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT,
  street_address TEXT NOT NULL,
  landmark TEXT,
  postal_code TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_customer_addresses_customer
  ON ascent_customer_addresses (customer_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_customer_default_address
  ON ascent_customer_addresses (customer_id)
  WHERE is_default = TRUE;

-- 3. Inventory Levels & Movement Ledger (P3-09)
CREATE TABLE IF NOT EXISTS ascent_inventory_levels (
  sku TEXT PRIMARY KEY,
  medusa_variant_id TEXT NOT NULL UNIQUE,
  medusa_product_id TEXT NOT NULL,
  garment_type TEXT NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  stocked_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stocked_quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  allow_backorder BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ascent_inventory_reserved_lte_stocked
    CHECK (allow_backorder = TRUE OR reserved_quantity <= stocked_quantity)
);

CREATE INDEX IF NOT EXISTS idx_ascent_inventory_product
  ON ascent_inventory_levels (medusa_product_id);

CREATE INDEX IF NOT EXISTS idx_ascent_inventory_garment
  ON ascent_inventory_levels (garment_type, color, size);

CREATE TABLE IF NOT EXISTS ascent_inventory_movements (
  id UUID PRIMARY KEY,
  sku TEXT NOT NULL REFERENCES ascent_inventory_levels (sku) ON DELETE RESTRICT,
  delta_stocked INTEGER NOT NULL DEFAULT 0,
  delta_reserved INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL CHECK (reason IN ('initial_seed', 'reserve', 'release', 'fulfill', 'restock', 'adjustment', 'return')),
  reference_id TEXT,
  actor_id TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_inventory_movements_sku_created
  ON ascent_inventory_movements (sku, created_at DESC);

-- 4. Persistent Carts & Cart Line Items (P3-07)
CREATE TABLE IF NOT EXISTS ascent_carts (
  id UUID PRIMARY KEY,
  customer_id TEXT,
  guest_token TEXT,
  region_code TEXT NOT NULL DEFAULT 'IQ' CHECK (region_code IN ('IQ', 'INTL')),
  currency_code TEXT NOT NULL DEFAULT 'IQD' CHECK (currency_code IN ('USD', 'IQD')),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ar', 'ckb')),
  shipping_address_id UUID REFERENCES ascent_customer_addresses (id) ON DELETE SET NULL,
  shipping_address_snapshot JSONB,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  medusa_cart_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ascent_carts_owner CHECK (customer_id IS NOT NULL OR guest_token IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_ascent_carts_customer_status
  ON ascent_carts (customer_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ascent_carts_guest_status
  ON ascent_carts (guest_token, status, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_carts_one_active_customer
  ON ascent_carts (customer_id)
  WHERE customer_id IS NOT NULL AND status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_carts_one_active_guest
  ON ascent_carts (guest_token)
  WHERE guest_token IS NOT NULL AND customer_id IS NULL AND status = 'active';

CREATE TABLE IF NOT EXISTS ascent_cart_items (
  id UUID PRIMARY KEY,
  cart_id UUID NOT NULL REFERENCES ascent_carts (id) ON DELETE CASCADE,
  medusa_product_id TEXT NOT NULL,
  medusa_variant_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  garment_type TEXT NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 500),
  design_project_id UUID REFERENCES ascent_design_projects (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_cart_items_cart
  ON ascent_cart_items (cart_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_ascent_cart_items_design_project
  ON ascent_cart_items (design_project_id);

-- 5. Immutable Orders & Order Line Items (P3-08 & P3-13)
CREATE TABLE IF NOT EXISTS ascent_orders (
  id UUID PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  medusa_order_id TEXT UNIQUE,
  source_cart_id UUID REFERENCES ascent_carts (id) ON DELETE SET NULL,
  customer_id TEXT,
  guest_token TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone_e164 TEXT NOT NULL,
  shipping_address_snapshot JSONB NOT NULL,
  region_code TEXT NOT NULL CHECK (region_code IN ('IQ', 'INTL')),
  currency_code TEXT NOT NULL CHECK (currency_code IN ('USD', 'IQD')),
  exchange_rate_id BIGINT REFERENCES ascent_exchange_rates (id),
  exchange_rate_iqd_per_usd INTEGER NOT NULL CHECK (exchange_rate_iqd_per_usd > 0),
  base_total_minor BIGINT NOT NULL CHECK (base_total_minor >= 0),
  customization_total_minor BIGINT NOT NULL CHECK (customization_total_minor >= 0),
  delivery_fee_minor BIGINT NOT NULL CHECK (delivery_fee_minor >= 0),
  total_minor BIGINT NOT NULL CHECK (total_minor >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'psp_card', 'psp_wallet')),
  payment_status TEXT NOT NULL DEFAULT 'cod_pending_collection'
    CHECK (payment_status IN ('pending', 'cod_pending_collection', 'authorized', 'captured', 'failed', 'refunded')),
  fulfillment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (fulfillment_status IN ('pending', 'in_production', 'packed', 'shipped', 'delivered', 'cancelled', 'returned')),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ar', 'ckb')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_orders_customer_created
  ON ascent_orders (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ascent_orders_email_created
  ON ascent_orders (customer_email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ascent_orders_status
  ON ascent_orders (fulfillment_status, payment_status, created_at DESC);

CREATE TABLE IF NOT EXISTS ascent_order_items (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES ascent_orders (id) ON DELETE RESTRICT,
  medusa_line_item_id TEXT NOT NULL,
  medusa_product_id TEXT NOT NULL,
  medusa_variant_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  garment_type TEXT NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 500),
  base_unit_usd_cents INTEGER NOT NULL CHECK (base_unit_usd_cents >= 0),
  customization_unit_usd_cents INTEGER NOT NULL CHECK (customization_unit_usd_cents >= 0),
  unit_minor BIGINT NOT NULL CHECK (unit_minor >= 0),
  line_subtotal_minor BIGINT NOT NULL CHECK (line_subtotal_minor >= 0),
  order_design_snapshot_id UUID REFERENCES ascent_order_design_snapshots (id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_order_items_order
  ON ascent_order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_ascent_order_items_snapshot
  ON ascent_order_items (order_design_snapshot_id);

-- Additional query index on Phase 1 snapshot table for production dashboard
CREATE INDEX IF NOT EXISTS idx_ascent_snapshots_production_status
  ON ascent_order_design_snapshots (production_status, created_at DESC);

-- Prevent accidental mutation of immutable order design snapshots
CREATE OR REPLACE FUNCTION ascent_prevent_snapshot_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.variant_snapshot IS DISTINCT FROM OLD.variant_snapshot)
     OR (NEW.layers_snapshot IS DISTINCT FROM OLD.layers_snapshot)
     OR (NEW.pricing_snapshot IS DISTINCT FROM OLD.pricing_snapshot)
     OR (NEW.currency_code IS DISTINCT FROM OLD.currency_code)
     OR (NEW.exchange_rate_iqd_per_usd IS DISTINCT FROM OLD.exchange_rate_iqd_per_usd)
     OR (NEW.garment_template_id IS DISTINCT FROM OLD.garment_template_id)
     OR (NEW.template_version IS DISTINCT FROM OLD.template_version)
  THEN
    RAISE EXCEPTION 'ascent_order_design_snapshots are immutable after checkout; only production_file_key and production_status may transition.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ascent_snapshot_immutable ON ascent_order_design_snapshots;
CREATE TRIGGER trg_ascent_snapshot_immutable
  BEFORE UPDATE ON ascent_order_design_snapshots
  FOR EACH ROW EXECUTE FUNCTION ascent_prevent_snapshot_mutation();

-- Attach updated_at triggers
DROP TRIGGER IF EXISTS trg_ascent_templates_updated_at ON ascent_garment_templates;
CREATE TRIGGER trg_ascent_templates_updated_at
  BEFORE UPDATE ON ascent_garment_templates
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_design_projects_updated_at ON ascent_design_projects;
CREATE TRIGGER trg_ascent_design_projects_updated_at
  BEFORE UPDATE ON ascent_design_projects
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_addresses_updated_at ON ascent_customer_addresses;
CREATE TRIGGER trg_ascent_addresses_updated_at
  BEFORE UPDATE ON ascent_customer_addresses
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_inventory_updated_at ON ascent_inventory_levels;
CREATE TRIGGER trg_ascent_inventory_updated_at
  BEFORE UPDATE ON ascent_inventory_levels
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_carts_updated_at ON ascent_carts;
CREATE TRIGGER trg_ascent_carts_updated_at
  BEFORE UPDATE ON ascent_carts
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_cart_items_updated_at ON ascent_cart_items;
CREATE TRIGGER trg_ascent_cart_items_updated_at
  BEFORE UPDATE ON ascent_cart_items
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

DROP TRIGGER IF EXISTS trg_ascent_orders_updated_at ON ascent_orders;
CREATE TRIGGER trg_ascent_orders_updated_at
  BEFORE UPDATE ON ascent_orders
  FOR EACH ROW EXECUTE FUNCTION ascent_set_updated_at();

-- Enable RLS on all Phase 3 Ascent tables (server-side Medusa DB role only; zero direct Supabase Data API exposure)
ALTER TABLE ascent_schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_inventory_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_order_items ENABLE ROW LEVEL SECURITY;
