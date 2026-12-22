function getCommerceHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (process.env.MEDUSA_PUBLISHABLE_KEY) {
    headers['x-publishable-api-key'] = process.env.MEDUSA_PUBLISHABLE_KEY;
  }
  return headers;
}

export async function POST(request: Request) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL;
  if (!baseUrl) {
    return Response.json({ error: 'MEDUSA_BACKEND_URL is not configured.' }, { status: 503 });
  }
  try {
    const body = await request.json();
    const upstream = await fetch(new URL('/store/ascent/poc-orders', baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getCommerceHeaders(),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
    const data = await upstream.json().catch(() => ({}));
    return Response.json(data, { status: upstream.status });
  } catch {
    return Response.json({ error: 'Commerce backend unavailable.' }, { status: 503 });
  }
}
