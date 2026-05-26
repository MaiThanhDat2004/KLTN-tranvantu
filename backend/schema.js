import { sql } from './db.js';

export async function initDb() {
  await sql`CREATE TABLE IF NOT EXISTS hotel_info (
    hotel_id INTEGER PRIMARY KEY,
    hotel_name TEXT NOT NULL,
    address_detail TEXT NOT NULL,
    hotline TEXT NOT NULL,
    email_contact TEXT NOT NULL,
    intro_description TEXT NOT NULL,
    cover_image TEXT NOT NULL,
    gps_lat DOUBLE PRECISION NOT NULL,
    gps_lng DOUBLE PRECISION NOT NULL
  );`;

  await sql`INSERT INTO hotel_info (
    hotel_id, hotel_name, address_detail, hotline, email_contact, intro_description, cover_image, gps_lat, gps_lng
  ) VALUES (
    1,
    'Default Hotel',
    'Default Address',
    '',
    '',
    '',
    '',
    0,
    0
  )
  ON CONFLICT (hotel_id) DO NOTHING;`;

  await sql`CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('customer', 'reception', 'owner')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`;

  await sql`CREATE TABLE IF NOT EXISTS guests (
    guest_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email_contact TEXT,
    id_card_number TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_guests_user_id ON guests(user_id);`;

  await sql`CREATE TABLE IF NOT EXISTS room_types (
    type_id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    base_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    capacity INTEGER NOT NULL CHECK (capacity > 0)
  );`;

  await sql`CREATE TABLE IF NOT EXISTS rooms (
    room_id SERIAL PRIMARY KEY,
    type_id INTEGER NOT NULL REFERENCES room_types(type_id) ON DELETE RESTRICT,
    room_number TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK (status IN ('Available', 'Dirty', 'Out_of_order')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_rooms_type_id ON rooms(type_id);`;

  await sql`CREATE TABLE IF NOT EXISTS room_pricing (
    pricing_id SERIAL PRIMARY KEY,
    type_id INTEGER NOT NULL REFERENCES room_types(type_id) ON DELETE CASCADE,
    date DATE NOT NULL,
    price_applied NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (type_id, date)
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_room_pricing_type_id ON room_pricing(type_id);`;

  await sql`CREATE TABLE IF NOT EXISTS promotions (
    promotion_id SERIAL PRIMARY KEY,
    promotion_code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value NUMERIC(12, 2) NOT NULL,
    max_discount_amount NUMERIC(12, 2),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_promotions_code ON promotions(promotion_code);`;

  await sql`CREATE TABLE IF NOT EXISTS bookings (
    booking_id SERIAL PRIMARY KEY,
    guest_id INTEGER NOT NULL REFERENCES guests(guest_id) ON DELETE RESTRICT,
    booking_code TEXT NOT NULL UNIQUE,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    deposit_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('Pending', 'Confirmed', 'Checked_In', 'Checked_Out', 'Cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_bookings_guest_id ON bookings(guest_id);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);`;

  await sql`CREATE TABLE IF NOT EXISTS booking_details (
    detail_id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    room_id INTEGER NOT NULL REFERENCES rooms(room_id) ON DELETE RESTRICT,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    actual_check_in TIMESTAMPTZ,
    actual_check_out TIMESTAMPTZ
  );`;
  await sql`CREATE INDEX IF NOT EXISTS idx_booking_details_booking_id ON booking_details(booking_id);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_booking_details_room_id ON booking_details(room_id);`;

  await sql`CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
  $$ LANGUAGE plpgsql;`;

  await sql`DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;`;
  await sql`CREATE TRIGGER trg_bookings_updated_at
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();`;

  await sql`INSERT INTO room_types (name, base_price, capacity)
  VALUES
    ('Standard Room', 100.00, 2),
    ('Deluxe Room', 150.00, 2),
    ('Suite', 250.00, 4)
  ON CONFLICT (name) DO NOTHING;`;

  await sql`INSERT INTO rooms (room_number, type_id, status)
  VALUES
    ('101', 1, 'Available'),
    ('102', 1, 'Available'),
    ('201', 2, 'Available'),
    ('301', 3, 'Available')
  ON CONFLICT (room_number) DO NOTHING;`;

  await sql`INSERT INTO promotions (promotion_code, discount_type, discount_value, max_discount_amount, start_date, end_date)
  VALUES
    ('EASY10', 'percent', 10.00, NULL, '2026-01-01', '2026-12-31'),
    ('SAVE50', 'fixed', 50.00, 100.00, '2026-01-01', '2026-12-31')
  ON CONFLICT (promotion_code) DO NOTHING;`;
}

