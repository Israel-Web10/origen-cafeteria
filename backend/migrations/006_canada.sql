-- Operación en Canadá: impuestos por provincia, Interac y tarjeta, zonas ubicadas en el mapa, chat con
-- traspaso a una persona, buzón de sugerencias y quejas, avisos al celular y doble factor para el personal.
--
-- Solo cambia la ESTRUCTURA. El cambio de moneda, zonas y datos del negocio lo hace scripts/switch-canada.js,
-- que se niega a tocar una base con pedidos reales en otra moneda.

-- ---------- Impuestos ----------
-- standard = lleva GST/HST (+ impuesto provincial) · prepared = comida o bebida preparada (en Ontario, si suman
-- CA$4 o menos, solo se cobra el 5 % federal) · zero = alimento básico con tasa 0 % (p. ej. café en grano)
ALTER TABLE products ADD COLUMN tax_category VARCHAR(10) NOT NULL DEFAULT 'standard'
  CHECK (tax_category IN ('standard','prepared','zero'));

ALTER TABLE orders
  ADD COLUMN tax_cents    INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  ADD COLUMN tax_included BOOLEAN NOT NULL DEFAULT FALSE,           -- precios con el impuesto ya dentro
  ADD COLUMN tax_region   CHAR(2),                                  -- provincia donde se entrega
  ADD COLUMN tax_lines    JSONB   NOT NULL DEFAULT '[]'::jsonb;     -- copia histórica: [{code, rate, base_cents, amount_cents}]

ALTER TABLE order_items ADD COLUMN tax_category VARCHAR(10) NOT NULL DEFAULT 'standard';

-- El total ahora incluye el impuesto. La regla anterior no tenía nombre propio: se busca por su definición.
DO $$
DECLARE c TEXT;
BEGIN
  SELECT conname INTO c FROM pg_constraint
   WHERE conrelid = 'orders'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%total_cents = %subtotal_cents%';
  IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE orders DROP CONSTRAINT %I', c); END IF;
END $$;
ALTER TABLE orders ADD CONSTRAINT orders_total_ck CHECK (
  total_cents = subtotal_cents - discount_cents + delivery_fee_cents + CASE WHEN tax_included THEN 0 ELSE tax_cents END
);

-- ---------- Pagos ----------
-- interac = Interac e-Transfer (la persona transfiere y el personal lo verifica)
-- terminal = tarjeta o Interac Debit en el datáfono al recoger
ALTER TABLE payment_methods DROP CONSTRAINT IF EXISTS payment_methods_type_check;
ALTER TABLE payment_methods ADD CONSTRAINT payment_methods_type_check CHECK (type IN ('qr','cash','card','interac','terminal'));
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_method_type_check;
ALTER TABLE payments ADD CONSTRAINT payments_method_type_check CHECK (method_type IN ('qr','cash','card','interac','terminal'));
CREATE INDEX payments_gateway_reference_idx ON payments (gateway_reference) WHERE gateway_reference IS NOT NULL;

-- Avisos de la pasarela ya procesados: Stripe puede enviar el mismo dos veces
CREATE TABLE gateway_events (
  id          VARCHAR(255) PRIMARY KEY,
  type        VARCHAR(80) NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Zonas de entrega en el mapa ----------
ALTER TABLE delivery_zones
  ADD COLUMN latitude  NUMERIC(10,7),
  ADD COLUMN longitude NUMERIC(10,7),
  ADD COLUMN province  CHAR(2);   -- vacío = la provincia del local

-- ---------- Chat ----------
CREATE TABLE chats (
  id              SERIAL PRIMARY KEY,
  token           VARCHAR(64) NOT NULL UNIQUE,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name            VARCHAR(100),
  contact         VARCHAR(150),
  locale          VARCHAR(5)  NOT NULL DEFAULT 'es',
  status          VARCHAR(10) NOT NULL DEFAULT 'bot' CHECK (status IN ('bot','waiting','staff','closed')),
  misses          INTEGER NOT NULL DEFAULT 0,        -- veces seguidas que el asistente no entendió
  staff_unread    INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chats_inbox_idx ON chats (status, last_message_at DESC);

CREATE TABLE chat_messages (
  id         BIGSERIAL PRIMARY KEY,
  chat_id    INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender     VARCHAR(8) NOT NULL CHECK (sender IN ('client','bot','staff')),
  staff_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body       VARCHAR(2000) NOT NULL,
  options    JSONB NOT NULL DEFAULT '[]'::jsonb,     -- botones que acompañan la respuesta del asistente
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_chat_idx ON chat_messages (chat_id, id);

-- ---------- Buzón de sugerencias y quejas ----------
CREATE TABLE feedback (
  id           SERIAL PRIMARY KEY,
  kind         VARCHAR(12) NOT NULL CHECK (kind IN ('sugerencia','queja','felicitacion')),
  message      VARCHAR(2000) NOT NULL,
  name         VARCHAR(100),
  contact      VARCHAR(150),
  order_number VARCHAR(30),
  locale       VARCHAR(5)  NOT NULL DEFAULT 'es',
  status       VARCHAR(10) NOT NULL DEFAULT 'nuevo' CHECK (status IN ('nuevo','en_proceso','resuelto')),
  staff_note   VARCHAR(1000),
  handled_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX feedback_inbox_idx ON feedback (status, created_at DESC);
CREATE TRIGGER feedback_touch BEFORE UPDATE ON feedback FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------- Avisos al celular del personal (Web Push) ----------
CREATE TABLE push_subscriptions (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint   VARCHAR(1000) NOT NULL UNIQUE,
  p256dh     VARCHAR(200) NOT NULL,
  auth       VARCHAR(100) NOT NULL,
  label      VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_ok_at TIMESTAMPTZ
);
-- Claves internas que genera el propio servidor (nunca salen por la API)
CREATE TABLE app_secrets (
  key        VARCHAR(60) PRIMARY KEY,
  value      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Doble factor (código de 6 dígitos) ----------
ALTER TABLE users
  ADD COLUMN totp_secret       TEXT,                         -- cifrado (AES-256-GCM)
  ADD COLUMN totp_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN totp_last_step    BIGINT,                       -- un mismo código no sirve dos veces
  ADD COLUMN totp_backup_codes TEXT[]  NOT NULL DEFAULT '{}'; -- huellas de los códigos de respaldo

-- ---------- Archivos dentro de la base (STORAGE_DRIVER=db) ----------
-- Para plataformas sin disco propio, como Vercel, cuando no hay un bucket S3/R2 contratado.
CREATE TABLE stored_files (
  bucket     VARCHAR(8)   NOT NULL CHECK (bucket IN ('public','private')),
  key        VARCHAR(300) NOT NULL,
  mime       VARCHAR(100) NOT NULL,
  data       BYTEA        NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket, key)
);
