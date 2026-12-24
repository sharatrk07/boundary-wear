# Boundary Wear: database and API contracts (draft 1)

## Conventions
- Money is stored as integer paise. The server calculates every price.
- IDs are UUIDs, except order numbers, which start at 1001.
- One schema per service. No foreign keys across schemas.
- REST base path `/api/v1`. Auth header: `Authorization: Bearer <JWT>`.
- Lists take `page` (from 0) and `pageSize` (default 20, max 100) and return `{items, page, pageSize, total}`.
- Errors use `application/problem+json`: `{title, status, detail}`.

## store-service REST
| Method and path | Access | Body or query | Success |
|---|---|---|---|
| POST /auth/register | public | email, password, name | 201 token |
| POST /auth/login | public | email, password | 200 token |
| GET /products | public | category, team, animeTheme, colour, size, fit, minPrice, maxPrice, q, sort | 200 list |
| GET /products/{id} | public | | 200 product, variants, images |
| GET /teams, /categories | public | | 200 list |
| POST /designs | user | productId, design JSON | 201 id, pricePaise |
| GET /designs/{id} | owner | | 200 design |
| GET /cart | user | | 200 cart with current prices |
| POST /cart/items | user | variantId, quantity, designId? | 201 cart |
| PATCH /cart/items/{id} | user | quantity | 200 cart |
| DELETE /cart/items/{id} | user | | 204 |
| POST /checkout | user | addressId; header Idempotency-Key | 201 order, reserved 10 min; 409 out of stock |
| POST /payments/stub/{orderId} | owner, test only | | 200 order |
| POST /payments/razorpay/order | user | orderId | 201 provider order |
| POST /payments/razorpay/verify | user | provider ids, signature | 200 order |
| POST /payments/razorpay/webhook | signature | provider event | 200 |
| GET /orders, /orders/{id} | owner | | 200 |
| GET, POST /addresses | user | address fields | 200, 201 |
| GET /deals/active | public | | 200 list |
| /admin/products, /admin/stock, /admin/deal-rules | admin | | CRUD |

Money amounts in query strings (minPrice, maxPrice) are in rupees.

## match-service
| Method and path | Access | Purpose |
|---|---|---|
| GET /matches/current | public | Current score |
| POST /admin/simulator/start | admin | Body: homeTeam, awayTeam |
| POST /admin/simulator/stop | admin | |

WebSocket `/ws/live`: subscribe to `/topic/match/{matchId}` and `/topic/deals`.

## chat-service
WebSocket `/ws/chat`: send to `/app/chat.send` `{sessionId, text}`; replies arrive on
`/user/queue/chat` as `{text, chips[], products[], filterState, action}`.
It calls store-service over REST with the user's token.

## Events (exchange `match.events`, topic)
Envelope: `{eventId, type, occurredAt, data}`

| Routing key | From | To | data |
|---|---|---|---|
| match.six, match.wicket | match | store | matchId, battingTeam, bowlingTeam |
| match.end | match | store | matchId, winnerTeam (null if tied) |
| deal.started, deal.ended | store | match | dealId, teamCode, category, percent, endsAt |

Events go through the `outbox` table. Consumers record `eventId` to skip duplicates.

## Schema: store
```sql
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
```

## Schema: match
```sql
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_team TEXT NOT NULL, away_team TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('SCHEDULED','LIVE','ENDED')),
  started_at TIMESTAMPTZ,
  CHECK (home_team <> away_team)
);
CREATE TABLE match_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id),
  sequence INT NOT NULL,
  type TEXT NOT NULL CHECK (type IN
    ('MATCH_START','BALL','FOUR','SIX','WICKET','OVER_END','MATCH_END')),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, sequence)
);
CREATE TABLE outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routing_key TEXT NOT NULL, payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), published_at TIMESTAMPTZ
);
```

## Schema: chat
```sql
CREATE TABLE chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  filter_state JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE chat_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES chat_sessions(id),
  sender TEXT NOT NULL CHECK (sender IN ('USER','BOT')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_session_idx ON chat_messages (session_id, id);
```
