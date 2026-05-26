import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { sql } from './db.js';
import { initDb } from './schema.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

function signToken(payload) {
  const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
  return jwt.sign(payload, secret, { expiresIn: '7d' });
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    req.user = jwt.verify(token, secret);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function authOptional(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    req.user = jwt.verify(token, secret);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function roleRequired(...roles) {
  return (req, res, next) => {
    if (!req.user?.role) return res.status(401).json({ error: 'Unauthenticated' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    return next();
  };
}

function createBookingCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

async function generateUniqueBookingCode() {
  let code;
  let exists;
  do {
    code = createBookingCode();
    exists = await sql`SELECT 1 FROM bookings WHERE booking_code = ${code} LIMIT 1`;
  } while (exists[0]);
  return code;
}

function ensureValidDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.toISOString().slice(0, 10));
}

function getDateStrings(startDate, endDate) {
  const result = [];
  const cursor = new Date(startDate);
  while (cursor < endDate) {
    result.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.post('/api/admin/db/init', async (req, res) => {
  try {
    await initDb();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, role } = req.body || {};
    if (!email || !password || !role) {
      return res.status(400).json({ error: 'email, password, role are required' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const rows = await sql`
      INSERT INTO users (email, password_hash, role)
      VALUES (${email}, ${password_hash}, ${role})
      RETURNING user_id, email, role, created_at
    `;
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email, password are required' });
    const rows = await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`;
    if (!rows[0]) return res.status(401).json({ error: 'Invalid credentials' });
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signToken({ user_id: user.user_id, email: user.email, role: user.role });
    res.json({ token });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/users/me', authRequired, async (req, res) => {
  try {
    const rows = await sql`
      SELECT u.user_id, u.email, u.role, u.created_at,
             g.full_name, g.phone, g.id_card_number
      FROM users u
      LEFT JOIN guests g ON g.user_id = u.user_id
      WHERE u.user_id = ${req.user.user_id}
      LIMIT 1
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.put('/api/users/me', authRequired, async (req, res) => {
  try {
    const { email } = req.body || {};
    const rows = await sql`
      UPDATE users
      SET email = COALESCE(${email}, email)
      WHERE user_id = ${req.user.user_id}
      RETURNING user_id, email, role, created_at
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Hotel Info
app.get('/api/hotel-info', authRequired, async (req, res) => {
  try {
    const r = await sql`
      SELECT hotel_id, hotel_name, address_detail, hotline, email_contact, intro_description, cover_image, gps_lat, gps_lng
      FROM hotel_info
      WHERE hotel_id = 1
    `;
    res.json(r[0] || null);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.put('/api/hotel-info', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const {
      hotel_name,
      address_detail,
      hotline,
      email_contact,
      intro_description,
      cover_image,
      gps_lat,
      gps_lng,
    } = req.body || {};
    const rows = await sql`
      UPDATE hotel_info
      SET
        hotel_name = COALESCE(${hotel_name}, hotel_name),
        address_detail = COALESCE(${address_detail}, address_detail),
        hotline = COALESCE(${hotline}, hotline),
        email_contact = COALESCE(${email_contact}, email_contact),
        intro_description = COALESCE(${intro_description}, intro_description),
        cover_image = COALESCE(${cover_image}, cover_image),
        gps_lat = COALESCE(${gps_lat}, gps_lat),
        gps_lng = COALESCE(${gps_lng}, gps_lng)
      WHERE hotel_id = 1
      RETURNING hotel_id, hotel_name, address_detail, hotline, email_contact, intro_description, cover_image, gps_lat, gps_lng
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Room Types
app.get('/api/room-types', async (req, res) => {

  try {
    const rows = await sql`SELECT * FROM room_types ORDER BY type_id DESC`;
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/room-types', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const { name, base_price, capacity } = req.body || {};
    if (!name || base_price == null || capacity == null) {
      return res.status(400).json({ error: 'name, base_price, capacity are required' });
    }
    const rows = await sql`
      INSERT INTO room_types (name, base_price, capacity)
      VALUES (${name}, ${base_price}, ${capacity})
      RETURNING *
    `;
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.put('/api/room-types/:id', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, base_price, capacity } = req.body || {};
    const rows = await sql`
      UPDATE room_types
      SET
        name = COALESCE(${name}, name),
        base_price = COALESCE(${base_price}, base_price),
        capacity = COALESCE(${capacity}, capacity)
      WHERE type_id = ${id}
      RETURNING *
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.delete('/api/room-types/:id', authRequired, roleRequired('owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await sql`DELETE FROM room_types WHERE type_id = ${id} RETURNING *`;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Rooms
app.get('/api/rooms', async (req, res) => {
  try {
    const capacityRaw = req.query.capacity;
    const capacity = capacityRaw === undefined ? null : Number(capacityRaw);

    if (capacityRaw !== undefined && (!Number.isFinite(capacity) || capacity <= 0)) {
      return res.status(400).json({ error: 'capacity must be a positive integer' });
    }

    let rows;
    if (capacity === null) {
      rows = await sql`
        SELECT rooms.*, room_types.name AS room_type_name, room_types.base_price, room_types.capacity
        FROM rooms
        JOIN room_types ON room_types.type_id = rooms.type_id
        ORDER BY rooms.room_id DESC
      `;
    } else {
      rows = await sql`
        SELECT rooms.*, room_types.name AS room_type_name, room_types.base_price, room_types.capacity
        FROM rooms
        JOIN room_types ON room_types.type_id = rooms.type_id
        WHERE room_types.capacity = ${capacity}
        ORDER BY rooms.room_id DESC
      `;
    }

    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/rooms', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const { room_number, type_id, status } = req.body || {};
    if (!room_number || !type_id) {
      return res.status(400).json({ error: 'room_number and type_id are required' });
    }
    const rows = await sql`
      INSERT INTO rooms (room_number, type_id, status)
      VALUES (${room_number}, ${type_id}, ${status || 'Available'})
      RETURNING *
    `;
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.put('/api/rooms/:id', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { room_number, type_id, status } = req.body || {};
    const rows = await sql`
      UPDATE rooms
      SET
        room_number = COALESCE(${room_number}, room_number),
        type_id = COALESCE(${type_id}, type_id),
        status = COALESCE(${status}, status)
      WHERE room_id = ${id}
      RETURNING *
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.put('/api/rooms/:id/status', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    if (!status) return res.status(400).json({ error: 'status is required' });
    const rows = await sql`
      UPDATE rooms
      SET status = ${status}
      WHERE room_id = ${id}
      RETURNING *
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Room Pricing
app.get('/api/room-pricing', async (req, res) => {
  try {
    const { type_id, date } = req.query;
    let rows;
    if (type_id && date) {
      rows = await sql`SELECT * FROM room_pricing WHERE type_id = ${Number(type_id)} AND date = ${date}`;
    } else if (type_id) {
      rows = await sql`SELECT * FROM room_pricing WHERE type_id = ${Number(type_id)}`;
    } else if (date) {
      rows = await sql`SELECT * FROM room_pricing WHERE date = ${date}`;
    } else {
      rows = await sql`SELECT * FROM room_pricing ORDER BY pricing_id DESC`;
    }
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/room-pricing', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const { type_id, date, price_applied } = req.body || {};
    if (!type_id || !date || price_applied == null) {
      return res.status(400).json({ error: 'type_id, date, price_applied are required' });
    }
    const rows = await sql`
      INSERT INTO room_pricing (type_id, date, price_applied)
      VALUES (${type_id}, ${date}, ${price_applied})
      RETURNING *
    `;
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.put('/api/room-pricing/:id', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { type_id, date, price_applied } = req.body || {};
    const rows = await sql`
      UPDATE room_pricing
      SET
        type_id = COALESCE(${type_id}, type_id),
        date = COALESCE(${date}, date),
        price_applied = COALESCE(${price_applied}, price_applied)
      WHERE pricing_id = ${id}
      RETURNING *
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.delete('/api/room-pricing/:id', authRequired, roleRequired('owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await sql`DELETE FROM room_pricing WHERE pricing_id = ${id} RETURNING *`;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Guests
app.post('/api/guests', authOptional, async (req, res) => {
  try {
    const { full_name, phone, email_contact, id_card_number } = req.body || {};
    if (!full_name || !id_card_number) {
      return res.status(400).json({ error: 'full_name and id_card_number are required' });
    }
    const user_id = req.user?.role === 'customer' ? req.user.user_id : null;
    const rows = await sql`
      INSERT INTO guests (user_id, full_name, phone, email_contact, id_card_number)
      VALUES (${user_id}, ${full_name}, ${phone || null}, ${email_contact || null}, ${id_card_number})
      RETURNING *
    `;
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.get('/api/guests', authRequired, roleRequired('customer', 'reception', 'owner'), async (req, res) => {
  try {
    let rows;
    if (req.user.role === 'customer') {
      rows = await sql`SELECT * FROM guests WHERE user_id = ${req.user.user_id} ORDER BY guest_id DESC`;
    } else {
      rows = await sql`SELECT * FROM guests ORDER BY guest_id DESC`;
    }
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/guests/:id', authRequired, roleRequired('customer', 'reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await sql`SELECT * FROM guests WHERE guest_id = ${id} LIMIT 1`;
    const guest = rows[0];
    if (!guest) return res.status(404).json({ error: 'Guest not found' });
    if (req.user.role === 'customer' && guest.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    res.json(guest);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.put('/api/guests/:id', authRequired, roleRequired('customer', 'reception', 'owner'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { full_name, phone, email_contact, id_card_number } = req.body || {};
    const existing = await sql`SELECT * FROM guests WHERE guest_id = ${id} LIMIT 1`;
    const guest = existing[0];
    if (!guest) return res.status(404).json({ error: 'Guest not found' });
    if (req.user.role === 'customer' && guest.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const rows = await sql`
      UPDATE guests
      SET
        full_name = COALESCE(${full_name}, full_name),
        phone = COALESCE(${phone}, phone),
        email_contact = COALESCE(${email_contact}, email_contact),
        id_card_number = COALESCE(${id_card_number}, id_card_number)
      WHERE guest_id = ${id}
      RETURNING *
    `;
    res.json(rows[0] || null);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

// Promotions
app.get('/api/promotions/validate', async (req, res) => {
  try {
    const code = String(req.query.code || '').trim().toUpperCase();
    const dateStr = String(req.query.date || '').trim();

    if (!code) return res.status(400).json({ valid: false, error: 'code is required' });

    const d = ensureValidDate(dateStr);
    // If no date passed or invalid => use today
    const validDate = d || new Date();

    const promoRows = await sql`
      SELECT *
      FROM promotions
      WHERE promotion_code = ${code}
        AND is_active = TRUE
        AND start_date <= ${validDate}
        AND end_date >= ${validDate}
      LIMIT 1
    `;

    const promo = promoRows[0];
    if (!promo) return res.json({ valid: false });

    res.json({
      valid: true,
      promotion: {
        promotion_id: promo.promotion_id,
        promotion_code: promo.promotion_code,
        discount_type: promo.discount_type,
        discount_value: promo.discount_value,
        max_discount_amount: promo.max_discount_amount,
        start_date: promo.start_date,
        end_date: promo.end_date,
      },
    });
  } catch (e) {
    res.status(500).json({ valid: false, error: String(e?.message || e) });
  }
});

// Bookings
app.post('/api/bookings', authOptional, async (req, res) => {

  try {
    const { guest_id, guest, details, deposit_amount = 0, notes, promotion_code } = req.body || {};
    if (!details || !Array.isArray(details) || details.length === 0) {
      return res.status(400).json({ error: 'details are required and must be an array' });
    }


    let guestRecord;
    if (guest_id) {
      const rows = await sql`SELECT * FROM guests WHERE guest_id = ${guest_id} LIMIT 1`;
      guestRecord = rows[0];
      if (!guestRecord) return res.status(404).json({ error: 'Guest not found' });
    } else if (guest) {
      const { full_name, phone, email_contact, id_card_number } = guest;
      if (!full_name || !id_card_number) {
        return res.status(400).json({ error: 'guest.full_name and guest.id_card_number are required' });
      }

      const normalizedEmail = typeof email_contact === 'string' ? email_contact.trim().toLowerCase() : '';
      let user_id = null;

      if (normalizedEmail) {
        const userRows = await sql`
          SELECT * FROM users
          WHERE lower(email) = ${normalizedEmail}
          LIMIT 1
        `;
        if (userRows[0]) {
          user_id = userRows[0].user_id;
        }
      }

      if (user_id == null && req.user?.role === 'customer') {
        user_id = req.user.user_id;
      }

      if (user_id != null) {
        const existingGuestRows = await sql`
          SELECT * FROM guests
          WHERE user_id = ${user_id}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        if (existingGuestRows[0]) {
          guestRecord = existingGuestRows[0];
        }
      }

      if (!guestRecord) {
        const rows = await sql`
          INSERT INTO guests (user_id, full_name, phone, email_contact, id_card_number)
          VALUES (${user_id}, ${full_name}, ${phone || null}, ${email_contact || null}, ${id_card_number})
          RETURNING *
        `;
        guestRecord = rows[0];
      }
    } else {
      return res.status(400).json({ error: 'guest_id or guest object is required' });
    }

    let totalAmount = 0;
    let subtotalAmount = 0;
    let discountAmount = 0;
    const detailsToInsert = [];


    for (const item of details) {
      const { room_id, check_in_date, check_out_date } = item || {};
      if (!room_id || !check_in_date || !check_out_date) {
        return res.status(400).json({ error: 'Each detail must include room_id, check_in_date, check_out_date' });
      }
      const checkIn = ensureValidDate(check_in_date);
      const checkOut = ensureValidDate(check_out_date);
      if (!checkIn || !checkOut || checkIn >= checkOut) {
        return res.status(400).json({ error: 'Invalid check-in/check-out dates' });
      }

      const overlap = await sql`
        SELECT 1
        FROM booking_details bd
        JOIN bookings b ON b.booking_id = bd.booking_id
        WHERE bd.room_id = ${room_id}
          AND b.status <> 'Cancelled'
          AND bd.check_in_date < ${checkOut}
          AND bd.check_out_date > ${checkIn}
        LIMIT 1
      `;
      if (overlap[0]) {
        return res.status(409).json({ error: 'Room is not available for that date range' });
      }

      const roomRows = await sql`
        SELECT r.room_id, rt.type_id, rt.base_price
        FROM rooms r
        JOIN room_types rt ON rt.type_id = r.type_id
        WHERE r.room_id = ${room_id}
        LIMIT 1
      `;
      const room = roomRows[0];
      if (!room) return res.status(404).json({ error: 'Room not found: ' + room_id });

      const priceRows = await sql`
        SELECT date, price_applied
        FROM room_pricing
        WHERE type_id = ${room.type_id}
          AND date >= ${checkIn}
          AND date < ${checkOut}
      `;
      const specialPriceMap = new Map(
        priceRows.map((row) => [
          row.date instanceof Date ? row.date.toISOString().slice(0, 10) : row.date,
          Number(row.price_applied),
        ])
      );

      const days = getDateStrings(checkIn, checkOut);
      const segmentTotal = days.reduce((sum, day) => {
        const price = specialPriceMap.has(day) ? specialPriceMap.get(day) : Number(room.base_price);
        return sum + price;
      }, 0);

      subtotalAmount += segmentTotal;
      totalAmount += segmentTotal;
      detailsToInsert.push({ room_id, check_in_date: checkIn.toISOString().slice(0, 10), check_out_date: checkOut.toISOString().slice(0, 10) });

    }

    // Apply promotion (optional)
    // promotion_code is applied to the whole booking subtotal_amount.
    // promotion_code is optional
    if (promotion_code) {
      const normalizedCode = String(promotion_code).trim().toUpperCase();


      // Use check-in date of the first detail as validation date (simple rule).
      // If you want per-segment validation, we can extend later.
      const firstDetail = details?.[0];
      const firstCheckIn = ensureValidDate(firstDetail?.check_in_date);

      if (firstCheckIn) {
        const promoRows = await sql`
          SELECT *
          FROM promotions
          WHERE promotion_code = ${normalizedCode}
            AND is_active = TRUE
            AND start_date <= ${firstCheckIn}
            AND end_date >= ${firstCheckIn}
          LIMIT 1
        `;

        const promo = promoRows[0];
        if (promo) {
          const dt = String(promo.discount_type);
          const dv = Number(promo.discount_value);
          const cap = promo.max_discount_amount == null ? null : Number(promo.max_discount_amount);

          if (dt === 'percent') {
            discountAmount = (subtotalAmount * dv) / 100;
          } else if (dt === 'fixed') {
            discountAmount = dv;
          }

          if (cap != null && Number.isFinite(cap)) {
            discountAmount = Math.min(discountAmount, cap);
          }

          // Never exceed subtotal
          discountAmount = Math.max(0, Math.min(discountAmount, subtotalAmount));

          totalAmount = Math.max(0, subtotalAmount - discountAmount);
        }
      }
    }

    const bookingCode = await generateUniqueBookingCode();
    const bookingRows = await sql`
      INSERT INTO bookings (guest_id, booking_code, total_amount, deposit_amount, status, notes)
      VALUES (${guestRecord.guest_id}, ${bookingCode}, ${totalAmount}, ${deposit_amount}, 'Pending', ${notes || null})
      RETURNING *
    `;

    const booking = bookingRows[0];

    for (const item of detailsToInsert) {
      await sql`
        INSERT INTO booking_details (booking_id, room_id, check_in_date, check_out_date)
        VALUES (${booking.booking_id}, ${item.room_id}, ${item.check_in_date}, ${item.check_out_date})
      `;
    }

    const result = await sql`
      SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_id = ${booking.booking_id}
      LIMIT 1
    `;
    res.status(201).json(result[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.get('/api/bookings', authRequired, roleRequired('customer', 'reception', 'owner'), async (req, res) => {
  try {
    let rows;
    if (req.user.role === 'customer') {
      rows = await sql`
        SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number
        FROM bookings b
        JOIN guests g ON g.guest_id = b.guest_id
        WHERE g.user_id = ${req.user.user_id}
        ORDER BY b.booking_id DESC
      `;
    } else {
      rows = await sql`
        SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number
        FROM bookings b
        JOIN guests g ON g.guest_id = b.guest_id
        ORDER BY b.booking_id DESC
      `;
    }
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/bookings/:id', authRequired, roleRequired('customer', 'reception', 'owner'), async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const rows = await sql`
      SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number, g.user_id
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_id = ${bookingId}
      LIMIT 1
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (req.user.role === 'customer' && booking.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const details = await sql`
      SELECT bd.*, r.room_number, rt.name AS room_type_name
      FROM booking_details bd
      JOIN rooms r ON r.room_id = bd.room_id
      JOIN room_types rt ON rt.type_id = r.type_id
      WHERE bd.booking_id = ${bookingId}
      ORDER BY bd.detail_id ASC
    `;
    delete booking.user_id;
    res.json({ booking, details });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/bookings/code/:code', authOptional, async (req, res) => {
  try {
    const code = req.params.code;
    const rows = await sql`
      SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_code = ${code}
      LIMIT 1
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    const details = await sql`
      SELECT bd.*, r.room_number, rt.name AS room_type_name
      FROM booking_details bd
      JOIN rooms r ON r.room_id = bd.room_id
      JOIN room_types rt ON rt.type_id = r.type_id
      WHERE bd.booking_id = ${booking.booking_id}
      ORDER BY bd.detail_id ASC
    `;
    res.json({ booking, details });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.put('/api/bookings/code/:code', authOptional, async (req, res) => {
  try {
    const code = req.params.code;
    const { guest, deposit_amount, notes } = req.body || {};
    if (!guest && deposit_amount == null && notes == null) {
      return res.status(400).json({ error: 'Không có dữ liệu cập nhật' });
    }

    const rows = await sql`
      SELECT b.booking_id, b.status, b.guest_id, g.user_id
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_code = ${code}
      LIMIT 1
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status !== 'Pending') {
      return res.status(400).json({ error: 'Booking chỉ có thể thay đổi khi đang Pending' });
    }
    if (req.user?.role === 'customer' && booking.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (guest) {
      await sql`
        UPDATE guests
        SET full_name = COALESCE(${guest.full_name}, full_name),
            phone = COALESCE(${guest.phone}, phone),
            email_contact = COALESCE(${guest.email_contact}, email_contact),
            id_card_number = COALESCE(${guest.id_card_number}, id_card_number)
        WHERE guest_id = ${booking.guest_id}
      `;
    }

    if (deposit_amount != null || notes != null) {
      await sql`
        UPDATE bookings
        SET deposit_amount = COALESCE(${deposit_amount}, deposit_amount),
            notes = COALESCE(${notes}, notes)
        WHERE booking_id = ${booking.booking_id}
      `;
    }

    const updatedRows = await sql`
      SELECT b.*, g.full_name, g.phone, g.email_contact, g.id_card_number
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_code = ${code}
      LIMIT 1
    `;
    const updatedBooking = updatedRows[0];
    const details = await sql`
      SELECT bd.*, r.room_number, rt.name AS room_type_name
      FROM booking_details bd
      JOIN rooms r ON r.room_id = bd.room_id
      JOIN room_types rt ON rt.type_id = r.type_id
      WHERE bd.booking_id = ${updatedBooking.booking_id}
      ORDER BY bd.detail_id ASC
    `;

    res.json({ booking: updatedBooking, details });
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.post('/api/bookings/code/:code/cancel', authOptional, async (req, res) => {
  try {
    const code = req.params.code;
    const rows = await sql`
      SELECT b.booking_id, b.status
      FROM bookings b
      WHERE b.booking_code = ${code}
      LIMIT 1
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status !== 'Pending') {
      return res.status(400).json({ error: 'Booking chỉ có thể hủy khi đang Pending' });
    }
    const updated = await sql`
      UPDATE bookings
      SET status = 'Cancelled'
      WHERE booking_id = ${booking.booking_id}
      RETURNING *
    `;
    res.json(updated[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.post('/api/bookings/:id/cancel', authRequired, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const rows = await sql`
      SELECT g.user_id
      FROM bookings b
      JOIN guests g ON g.guest_id = b.guest_id
      WHERE b.booking_id = ${bookingId}
      LIMIT 1
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (req.user.role === 'customer' && booking.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const updated = await sql`
      UPDATE bookings
      SET status = 'Cancelled'
      WHERE booking_id = ${bookingId} AND status = 'Pending'
      RETURNING *
    `;
    if (!updated[0]) return res.status(400).json({ error: 'Booking cannot be cancelled' });
    res.json(updated[0]);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.put('/api/bookings/:id/status', authRequired, roleRequired('reception', 'owner'), async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { status } = req.body || {};
    if (!status) return res.status(400).json({ error: 'status is required' });
    if (!['Pending', 'Confirmed', 'Checked_In', 'Checked_Out', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const rows = await sql`
      UPDATE bookings
      SET status = ${status}
      WHERE booking_id = ${bookingId}
      RETURNING *
    `;
    const booking = rows[0];
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (status === 'Confirmed') {
      await sql`
        UPDATE rooms
        SET status = 'Out_of_order'
        WHERE room_id IN (
          SELECT room_id FROM booking_details WHERE booking_id = ${bookingId}
        )
      `;
    }
    if (status === 'Checked_In') {
      await sql`
        UPDATE booking_details
        SET actual_check_in = COALESCE(actual_check_in, NOW())
        WHERE booking_id = ${bookingId}
      `;
    }
    if (status === 'Checked_Out') {
      await sql`
        UPDATE booking_details
        SET actual_check_out = COALESCE(actual_check_out, NOW())
        WHERE booking_id = ${bookingId}
      `;
      await sql`
        UPDATE rooms
        SET status = 'Dirty'
        WHERE room_id IN (
          SELECT room_id FROM booking_details WHERE booking_id = ${bookingId}
        )
      `;
    }
    res.json(booking);
  } catch (e) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.listen(PORT, () => {
  console.log('Server is running on port', PORT);
});
