// The key is public by design: it can only call the functions in the database.
const api = async (name, args = {}) => {
  const r = await fetch('https://mjgzmoqwfmjorfjelphh.supabase.co/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: 'sb_publishable_51ADuM1ufd1C6XA6vAS2_A_9xQHR0Dv', 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout?.(20000)
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.message || 'failed');
  return d;
};
