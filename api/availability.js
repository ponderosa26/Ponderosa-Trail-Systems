// GET /api/availability
//
// Runs on Vercel's server, never in the visitor's browser.
// It tells the calendar which dates each item is already out.
// It sends back dates only: no names, emails or order details.
//
// Example answer, with one tent out June 7 to 10 and everything else free:
// { "rooftop-tent": [ [["2027-06-07","2027-06-10"]], [] ],
//   "kitchen-kit":  [ [], [] ] }

module.exports = async (req, res) => {
  // Don't let browsers or Vercel save an old answer.
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Only GET is allowed' });
  }

  // The two private settings saved in Vercel. Capital letters matter in these names,
  // so each line also accepts the lowercase spelling they were first saved with.
  const url = (process.env.SUPABASE_URL || process.env.supabase_url || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.supabase_SECRET_KEY || '').trim();
  if (!url || !key) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY');
    return res.status(500).json({ error: 'Availability is not set up' });
  }

  // Ask the database a question and return the rows it finds.
  const ask = async (question) => {
    const answer = await fetch(url + '/rest/v1/' + question, { headers: { apikey: key } });
    if (!answer.ok) throw new Error('Supabase said ' + answer.status + ': ' + (await answer.text()));
    return answer.json();
  };

  try {
    // Start from yesterday, because the server's clock runs ahead of Utah's.
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const [units, bookings] = await Promise.all([
      ask('gear_units?select=id,gear_type_id&is_active=eq.true&order=id'),
      ask('bookings?select=unit_id,pickup_date,return_date,status,hold_expires_at&status=neq.cancelled&return_date=gte.' + from + '&order=pickup_date')
    ]);

    // A hold that ran out no longer takes up dates.
    const now = Date.now();
    const current = bookings.filter((b) =>
      !(b.status === 'held' && b.hold_expires_at && new Date(b.hold_expires_at) <= now));

    // Group the booked dates by item, and the items by gear type.
    const result = {};
    units.forEach((unit) => {
      const busy = current
        .filter((b) => b.unit_id === unit.id)
        .map((b) => [b.pickup_date, b.return_date]);
      (result[unit.gear_type_id] = result[unit.gear_type_id] || []).push(busy);
    });

    return res.status(200).json(result);
  } catch (err) {
    // Details go to Vercel's private logs. Visitors only see a general message.
    console.error(err);
    return res.status(502).json({ error: 'Could not check availability' });
  }
};
