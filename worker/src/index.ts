// worker/src/index.ts — Cloudflare Worker entry point (router)

import { RoomDurableObject } from './room';
import { errorResponse, withCors } from './utils';

export { RoomDurableObject };

interface Env {
  ROOM_DO: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return withCors(new Response(null, { status: 204 }), origin);
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // Only handle /api/* routes
    if (!path.startsWith('/api/')) {
      return withCors(errorResponse('Not found', 404), origin);
    }

    const response = await routeRequest(request, env, path);
    return withCors(response, origin);
  },
} satisfies ExportedHandler<Env>;

/* ------------------------------------------------------------------ */
/*  Route dispatcher                                                   */
/* ------------------------------------------------------------------ */

async function routeRequest(request: Request, env: Env, path: string): Promise<Response> {
  // POST /api/rooms — create room
  if (request.method === 'POST' && path === '/api/rooms') {
    return handleCreateRoom(request, env);
  }

  // Match /api/rooms/:code/*
  const match = path.match(/^\/api\/rooms\/([A-Z0-9]{4,8})\/?(.*)$/i);
  if (!match) return errorResponse('Not found', 404);

  const roomCode = match[1].toUpperCase();
  const action = match[2]; // join | start | answer | state | ''

  const doId = env.ROOM_DO.idFromName(roomCode);
  const stub = env.ROOM_DO.get(doId);

  // Map action to internal DO path
  let doPath: string;
  let method = request.method;

  if (method === 'POST' && action === 'join') doPath = '/join';
  else if (method === 'POST' && action === 'start') doPath = '/start';
  else if (method === 'POST' && action === 'answer') doPath = '/answer';
  else if (method === 'GET' && (action === 'state' || action === '')) doPath = '/state';
  else return errorResponse('Not found', 404);

  return stub.fetch(new Request(`https://do${doPath}`, {
    method,
    headers: request.headers,
    body: method === 'POST' ? request.body : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/*  Create room — generates roomCode in router, passes to DO          */
/* ------------------------------------------------------------------ */

async function handleCreateRoom(request: Request, env: Env): Promise<Response> {
  // Generate roomCode here so we can key the DO by it
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const roomCode = Array.from(bytes, (b) => chars[b % chars.length]).join('');

  const doId = env.ROOM_DO.idFromName(roomCode);
  const stub = env.ROOM_DO.get(doId);

  // Clone request body and inject roomCode
  const body = await request.json() as Record<string, unknown>;
  body.roomCode = roomCode;

  return stub.fetch(new Request('https://do/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...Object.fromEntries(request.headers) },
    body: JSON.stringify(body),
  }));
}
