// Imite la partie « comptes » de Supabase et relaie /rest/v1 vers PostgREST. Pour les tests seulement.
import http from 'node:http'; import { SignJWT, decodeJwt } from 'jose'; import pg from 'pg';
const S = new TextEncoder().encode('un-secret-de-test-assez-long-pour-hs256-0123456789');
const db = new pg.Pool({ host: 'localhost', port: 5544, user: 'postgres', database: 'postgres' });
const session = async (u) => ({ access_token: await new SignJWT({ role: 'authenticated', email: u.email }).setProtectedHeader({ alg: 'HS256' }).setSubject(u.id).setExpirationTime('1h').sign(S), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: u.id, user: { id: u.id, email: u.email, aud: 'authenticated', user_metadata: {}, app_metadata: {} } });
export const serveur = http.createServer(async (q, r) => {
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (q.method === 'OPTIONS') { r.writeHead(204, H); return r.end(); }
  let b = ''; for await (const c of q) b += c;
  const J = (c, o) => { r.writeHead(c, { ...H, 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }, u = new URL(q.url, 'http://x');
  try {
    if (u.pathname.startsWith('/rest/v1')) { const h = { ...q.headers }; delete h.host; delete h['content-length']; delete h.connection; if (!/^Bearer ey/.test(h.authorization || '')) delete h.authorization;
      const x = await fetch('http://localhost:3055' + q.url.slice(8), { method: q.method, headers: h, body: b || undefined }); const t = await x.text(); r.writeHead(x.status, { ...H, 'content-type': x.headers.get('content-type') || 'application/json' }); return r.end(t); }
    const o = b ? JSON.parse(b) : {};
    if (u.pathname.endsWith('/signup')) { const x = await db.query('insert into auth.users(email,mdp,raw_user_meta_data) values($1,$2,$3) returning *', [o.email, o.password, o.data]); return J(200, await session(x.rows[0])); }
    if (u.pathname.endsWith('/token')) { const x = u.searchParams.get('grant_type') === 'refresh_token' ? await db.query('select * from auth.users where id=$1', [o.refresh_token]) : await db.query('select * from auth.users where email=$1 and mdp=$2', [o.email, o.password]); return x.rows[0] ? J(200, await session(x.rows[0])) : J(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
    if (u.pathname.endsWith('/user')) { const id = decodeJwt(q.headers.authorization.slice(7)).sub; if (q.method === 'PUT') await db.query('update auth.users set mdp=$2 where id=$1', [id, o.password]); return J(200, { id, email: 'x' }); }
    J(200, {});
  } catch (e) { J(e.code === '23505' ? 422 : 500, { msg: e.code === '23505' ? 'User already registered' : e.message }); }
});
if (process.argv[2]) serveur.listen(+process.argv[2], () => console.log('faux supabase', process.argv[2]));
