CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER','ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));
CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  line1 TEXT NOT NULL, line2 TEXT, city TEXT NOT NULL,
  state TEXT NOT NULL, pincode TEXT NOT NULL
);
CREATE TABLE teams (
  code TEXT PRIMARY KEY, name TEXT NOT NULL,
  primary_colour TEXT NOT NULL, secondary_colour TEXT NOT NULL
);
CREATE TABLE categories (code TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  category_code TEXT NOT NULL REFERENCES categories(code),
  team_code TEXT REFERENCES teams(code),
  anime_theme TEXT,
  price_paise INT NOT NULL CHECK (price_paise > 0),
  attributes JSONB NOT NULL DEFAULT '{}',
  customisable BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  search TSVECTOR GENERATED ALWAYS AS
    (to_tsvector('english', name || ' ' || description)) STORED
);
CREATE INDEX products_filter_idx ON products (category_code, team_code, price_paise) WHERE active;
CREATE INDEX products_search_idx ON products USING GIN (search);
CREATE INDEX products_attr_idx ON products USING GIN (attributes);
CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  size TEXT NOT NULL, colour TEXT NOT NULL, fit TEXT NOT NULL DEFAULT 'regular',
  stock INT NOT NULL CHECK (stock >= 0),
  UNIQUE (product_id, size, colour, fit)
);
CREATE TABLE product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  url TEXT NOT NULL, position INT NOT NULL DEFAULT 0
);
CREATE TABLE designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  product_id UUID NOT NULL REFERENCES products(id),
  design JSONB NOT NULL,
  surcharge_paise INT NOT NULL CHECK (surcharge_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id)
);
CREATE TABLE cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  design_id UUID REFERENCES designs(id),
  quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 10)
);
CREATE TABLE orders (
  id BIGINT GENERATED ALWAYS AS IDENTITY (START WITH 1001) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN
    ('PENDING_PAYMENT','PAID','SHIPPED','DELIVERED','EXPIRED','REFUND_REQUIRED')),
  total_paise INT NOT NULL CHECK (total_paise >= 0),
  shipping_address JSONB NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id BIGINT NOT NULL REFERENCES orders(id),
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  design_id UUID REFERENCES designs(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price_paise INT NOT NULL CHECK (unit_price_paise >= 0),
  deal_id UUID
);
CREATE TABLE order_status_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL, changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE stock_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id BIGINT NOT NULL REFERENCES orders(id),
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX reservations_variant_idx ON stock_reservations (variant_id, expires_at);
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id BIGINT NOT NULL REFERENCES orders(id),
  provider_order_id TEXT NOT NULL UNIQUE,
  provider_payment_id TEXT UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('CREATED','CAPTURED','FAILED'))
);
CREATE TABLE payment_events (
  event_id TEXT PRIMARY KEY, received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE deal_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (event_type IN ('SIX','WICKET','MATCH_END')),
  team_role TEXT NOT NULL CHECK (team_role IN ('BATTING','BOWLING','WINNER')),
  category_code TEXT REFERENCES categories(code),
  percent INT NOT NULL CHECK (percent BETWEEN 1 AND 90),
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  stock_limit INT NOT NULL CHECK (stock_limit > 0),
  cooldown_minutes INT NOT NULL DEFAULT 5,
  enabled BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE active_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID NOT NULL REFERENCES deal_rules(id),
  team_code TEXT NOT NULL REFERENCES teams(code),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','ENDED')),
  starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL,
  units_sold INT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX one_active_deal_per_team ON active_deals (team_code) WHERE status = 'ACTIVE';
ALTER TABLE order_items ADD FOREIGN KEY (deal_id) REFERENCES active_deals(id);
CREATE TABLE outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routing_key TEXT NOT NULL, payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), published_at TIMESTAMPTZ
);
CREATE INDEX outbox_pending_idx ON outbox (created_at) WHERE published_at IS NULL;
CREATE TABLE processed_events (
  event_id UUID PRIMARY KEY, processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
