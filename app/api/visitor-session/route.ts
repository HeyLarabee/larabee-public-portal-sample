// app/api/visitor-session/route.ts
//
// Endpoint the browser calls to (re)mint a short-lived session token — used to
// refresh the token when one expires mid-session. The refresh keeps the same
// anonymous identity (so progress carries over) by reading the visitor cookie.

import { cookies } from 'next/headers';
import { mintVisitorSession } from '@/lib/larabee';
import { VISITOR_COOKIE } from '@/lib/visitor-cookie';

export const dynamic = 'force-dynamic';

export async function POST(req: Request): Promise<Response> {
  // The persisted cookie is the source of truth for who this visitor is; prefer
  // it so a mid-session refresh doesn't mint a new identity. Fall back to a
  // body-supplied id, else mint fresh.
  const store = await cookies();
  let visitorId: string | undefined = store.get(VISITOR_COOKIE)?.value || undefined;
  if (!visitorId) {
    try {
      const body = (await req.json()) as { visitor_id?: string };
      visitorId = typeof body?.visitor_id === 'string' ? body.visitor_id : undefined;
    } catch {
      // no body — mint a fresh identity
    }
  }
  try {
    const session = await mintVisitorSession(visitorId);
    return Response.json({
      visitor_token: session.visitor_token,
      visitor_id: session.visitor_id,
      expires_in: session.expires_in,
    });
  } catch {
    return Response.json({ error: 'visitor_session_failed' }, { status: 502 });
  }
}
