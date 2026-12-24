// POST /api/request-booking
//
// Receives the rental form, checks it, and asks the database to hold the dates.
// Never trust the browser: anyone can send anything here, so every field is
// checked again on the server even though the form already checked it.

// Which inventory each choice in the gear menu needs.
const NEEDS = {
  'Rooftop tent': ['rooftop-tent'],
  'Camp kitchen kit': ['kitchen-kit'],
  'Rooftop tent and kitchen kit': ['rooftop-tent', 'kitchen-kit']
};

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }

  let body;
  try { body = req.body; } catch (err) { body = null; }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, reason: 'invalid' });

  // A hidden field that people never see. Simple bots fill it in, so ignore them.
  if (text(body.website, 100)) return res.status(400).json({ ok: false, reason: 'invalid' });

  const needs = Object.prototype.hasOwnProperty.call(NEEDS, body.gear) ? NEEDS[body.gear] : null;
  const name = text(body.name, 100);
  const email = text(body.email, 200);
  const start = text(body.start, 10);
  const end = text(body.end, 10);
  const vehicle = text(body.vehicle, 200);
  const crossbars = text(body.crossbars, 10);

  if (!needs || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isDate(start) || !isDate(end)) {
    return res.status(400).json({ ok: false, reason: 'invalid' });
  }

  // Everyone says how they're getting here. People flying in also give
  // their arrival time and a phone number, so pickup can be planned.
  const trip = text(body.trip, 20);
  const flying = trip === 'Flying in';
  const phone = text(body.phone, 40);
  const arrival = text(body.arrival, 100);
  if (!flying && trip !== 'Local pickup') return res.status(400).json({ ok: false, reason: 'trip' });
  if (flying && (arrival.length < 2 || phone.replace(/\D/g, '').length < 7)) {
    return res.status(400).json({ ok: false, reason: 'arrival' });
  }

  // A rooftop tent has to fit the vehicle, so those two answers are required.
  const needsVehicle = needs.includes('rooftop-tent');
  if (needsVehicle && (vehicle.length < 3 || !['Yes', 'No', 'Not sure'].includes(crossbars))) {
    return res.status(400).json({ ok: false, reason: 'vehicle' });
  }

  const url = (process.env.SUPABASE_URL || process.env.supabase_url || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.supabase_SECRET_KEY || '').trim();

  try {
    if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY');

    // Run the request_booking function in the database.
    const answer = await fetch(url + '/rest/v1/rpc/request_booking', {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_gear_types: needs,
        p_pickup: start,
        p_return: end,
        p_name: name,
        p_email: email,
        p_phone: phone,
        p_vehicle: needsVehicle ? vehicle : '',
        p_crossbars: needsVehicle ? crossbars : '',
        p_trip_type: trip,
        p_arrival: flying ? arrival : '',
        p_staying: flying ? text(body.staying, 200) : '',
        p_notes: text(body.notes, 2000)
      })
    });
    if (!answer.ok) throw new Error('Supabase said ' + answer.status + ': ' + (await answer.text()));

    const result = await answer.json();
    if (result.ok) return res.status(201).json(result);
    const status = { taken: 409, too_many: 429 }[result.reason] || 400;
    return res.status(status).json(result);
  } catch (err) {
    console.error(err);
    return res.status(502).json({ ok: false, reason: 'server' });
  }
};
