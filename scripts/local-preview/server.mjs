// 手元のPCで見た目を確認するための簡易データベース（Docker不要）。
// Supabase の代わりに PGlite を動かし、このアプリが使う範囲の REST API だけを再現する。
// 本番では使わないこと。127.0.0.1 からしか接続できず、画像アップロードとAI機能は動かない。
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { PGlite, types } from "@electric-sql/pglite";

const root = new URL("../../", import.meta.url);
const PORT = Number(process.env.PREVIEW_DB_PORT || 54421);
const dataDir = process.env.PREVIEW_DB_DIR || fileURLToPath(new URL(".local-preview-db", root));
const fresh = !existsSync(dataDir);
if (fresh) mkdirSync(dataDir, { recursive: true });
const asText = (v) => v;
// 本物の REST API と同じ ISO 形式（2026-12-30T09:00:00+00:00）で返す
const asIso = (v) => v.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00");
const db = await PGlite.create(dataDir, { parsers: { [types.INT8]: Number, [types.DATE]: asText, [types.TIMESTAMPTZ]: asIso, [types.TIMESTAMP]: asIso } });

const ADMIN = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "admin@example.com", app_metadata: { provider: "email", roles: ["admin"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" };
const LOCAL_PASSWORD = "admin123456"; // supabase/seed.sql と同じ、手元確認専用の値

if (fresh) try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role; create role supabase_admin; create role supabase_auth_admin;
    create schema auth; create schema storage; create schema extensions;
    create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, raw_app_meta_data jsonb, is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create function auth.role() returns text language sql as 'select null::text';
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
    insert into auth.users (id, email, raw_app_meta_data) values ('${ADMIN.id}', '${ADMIN.email}', '{"roles":["admin"]}');`);
  await db.exec(readFileSync(new URL("supabase/ashiya/00_create_tables.sql", root), "utf8"));
  await db.exec(readFileSync(new URL("supabase/ashiya/01_initial_data.sql", root), "utf8"));
  console.log("データベースを新しく作りました");
} catch (e) {
  console.error(`データベースを作れませんでした: ${e.message}`);
  await db.close();
  rmSync(dataDir, { recursive: true, force: true }); // いま作りかけた分だけを消す
  process.exit(1);
}

const cols = new Map();
for (const r of (await db.query(`select table_name t, column_name c, udt_name u, is_generated g from information_schema.columns where table_schema='public'`)).rows) {
  if (!cols.has(r.t)) cols.set(r.t, new Map());
  cols.get(r.t).set(r.c, r);
}
const fks = (await db.query(`select c.conname n, c.conrelid::regclass::text a, a.attname ac, c.confrelid::regclass::text b, f.attname bc
  from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] join pg_attribute f on f.attrelid=c.confrelid and f.attnum=c.confkey[1]
  where c.contype='f' and array_length(c.conkey,1)=1`)).rows.map((r) => ({ ...r, a: r.a.replace("public.", ""), b: r.b.replace("public.", "") }));
const pks = new Map((await db.query(`select c.conrelid::regclass::text t, array_agg(a.attname::text) k from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey) where c.contype='p' group by 1`)).rows.map((r) => [r.t.replace("public.", ""), r.k]));
const uniques = new Set((await db.query(`select conrelid::regclass::text||'.'||a.attname k from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where contype in ('u','p') and array_length(conkey,1)=1`)).rows.map((r) => r.k.replace("public.", "")));

class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const ident = (s) => `"${String(s).replaceAll('"', '""')}"`;
const splitTop = (s) => {
  const out = []; let depth = 0, quoted = false, cur = "";
  for (const c of s) {
    if (c === '"') quoted = !quoted;
    if (!quoted && (c === "(" || c === "{")) depth++;
    if (!quoted && (c === ")" || c === "}")) depth--;
    if (c === "," && !depth && !quoted) { out.push(cur); cur = ""; } else cur += c;
  }
  if (cur) out.push(cur);
  return out;
};
const unquote = (s) => (s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1).replace(/\\(.)/g, "$1") : s);

function parseSelect(str) {
  return splitTop(str.replace(/\s+/g, "")).map((part) => {
    const p = part.indexOf("(");
    const head = p < 0 ? part : part.slice(0, p);
    const [, alias, rest] = head.match(/^(?:([^:]+):(?!:))?(.*)$/);
    if (p < 0) return { col: rest, alias };
    const [name, ...hints] = rest.split("!");
    return { embed: name, alias: alias || name, inner: hints.includes("inner"), hint: hints.find((h) => h !== "inner" && h !== "left"), items: parseSelect(part.slice(p + 1, -1)) };
  });
}
function relation(table, item) {
  const ok = (f) => !item.hint || f.n === item.hint || f.ac === item.hint || f.a === item.hint;
  const one = fks.find((f) => f.a === table && f.b === item.embed && ok(f));
  if (one) return { many: false, on: (p, c) => `${c}.${ident(one.bc)}=${p}.${ident(one.ac)}` };
  const many = fks.find((f) => f.b === table && f.a === item.embed && ok(f));
  if (many) return { many: !uniques.has(`${many.a}.${many.ac}`), on: (p, c) => `${c}.${ident(many.ac)}=${p}.${ident(many.bc)}` };
  for (const l of fks.filter((f) => f.b === table && f.a !== table)) {
    const r = fks.find((f) => f.a === l.a && f.b === item.embed);
    if (r) return { many: true, on: (p, c) => `exists(select 1 from public.${ident(l.a)} j where j.${ident(l.ac)}=${p}.${ident(l.bc)} and j.${ident(r.ac)}=${c}.${ident(r.bc)})` };
  }
  throw new ApiError(400, "PGRST200", `Could not find a relationship between '${table}' and '${item.embed}'`);
}

const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike", cs: "@>", cd: "<@", ov: "&&", match: "~", imatch: "~*" };
class Query {
  params = []; n = 0;
  bind(v) { this.params.push(v); return `$${this.params.length}`; }
  column(table, alias, name) {
    const [base, ...path] = name.split(/->>?/);
    const c = cols.get(table)?.get(base);
    if (!c) throw new ApiError(400, "42703", `column ${table}.${base} does not exist`);
    let sql = `${alias}.${ident(base)}`, type = c.u;
    if (path.length) { type = "text"; const parts = name.match(/->>?[^-]+/g); for (const s of parts) sql += s.startsWith("->>") ? `->>'${s.slice(3).replaceAll("'", "''")}'` : `->'${s.slice(2).replaceAll("'", "''")}'`; }
    return { sql, type };
  }
  cond(table, alias, name, expr) {
    let neg = "";
    if (expr.startsWith("not.")) { neg = "not "; expr = expr.slice(4); }
    const dot = expr.indexOf("."); const op = expr.slice(0, dot); let val = expr.slice(dot + 1);
    const { sql, type } = this.column(table, alias, name);
    const cast = type.startsWith("_") ? `${ident(type.slice(1))}[]` : cols.get(table).get(name)?.u ? `${["text", "uuid", "bool", "int4", "int8", "jsonb", "date", "timestamptz"].includes(type) ? type : `public.${ident(type)}`}` : "text";
    if (op === "is") { if (!/^(null|true|false|unknown)$/.test(val)) throw new ApiError(400, "PGRST100", "bad is"); return `${neg}(${sql} is ${val})`; }
    if (op === "in") { const vs = splitTop(val.slice(1, -1)).map((v) => `${this.bind(unquote(v))}::text::${cast}`); return `${neg}(${vs.length ? `${sql} in (${vs.join(",")})` : "false"})`; }
    if (!OPS[op]) throw new ApiError(400, "PGRST100", `unsupported operator ${op}`);
    if (op.includes("like")) return `${neg}(${sql}::text ${OPS[op]} ${this.bind(unquote(val).replaceAll("*", "%"))})`;
    return `${neg}(${sql} ${OPS[op]} ${this.bind(unquote(val))}::text::${cast})`;
  }
  logic(table, alias, kind, body) {
    return `(${splitTop(body.slice(1, -1)).map((p) => {
      const g = p.match(/^(not\.)?(and|or)(\(.*\))$/s);
      if (g) return `${g[1] ? "not " : ""}${this.logic(table, alias, g[2], g[3])}`;
      const i = p.indexOf("."); return this.cond(table, alias, p.slice(0, i), p.slice(i + 1));
    }).join(` ${kind} `) || "true"})`;
  }
  /** search params のうち prefix（埋め込み先）に属する条件だけを取り出す */
  scope(params, prefix) {
    const s = { where: [], order: null, limit: null, offset: null };
    for (const [k, v] of params) {
      if (prefix ? !k.startsWith(`${prefix}.`) : false) continue;
      s.where.push([prefix ? k.slice(prefix.length + 1) : k, v]);
    }
    return s;
  }
  select(table, items, params, prefix, link) {
    const a = `t${this.n++}`;
    const fields = [], where = link ? [link(a)] : [];
    const embeds = items.filter((i) => i.embed);
    for (const i of items) {
      if (i.embed) continue;
      if (i.col === "*") for (const c of cols.get(table)?.keys() ?? []) fields.push([c, `${a}.${ident(c)}`]);
      else if (i.col) { const name = i.col.split("::")[0]; fields.push([i.alias || name.split(/->>?/).pop(), this.column(table, a, name).sql]); }
    }
    for (const e of embeds) {
      const r = relation(table, e); const path = prefix ? `${prefix}.${e.alias}` : e.alias;
      const p2 = [...params].map(([k, v]) => (e.alias !== e.embed && k.startsWith(`${prefix ? `${prefix}.` : ""}${e.embed}.`) ? [k.replace(`${e.embed}.`, `${e.alias}.`), v] : [k, v]));
      const sub = this.select(e.embed, e.items, p2, path, (c) => r.on(a, c));
      fields.push([e.alias, r.many ? `(select coalesce(json_agg(x),'[]'::json) from (${sub.sql}) x)` : `(select row_to_json(x) from (${sub.sql}) x limit 1)`]);
      if (e.inner) where.push(`exists(${this.select(e.embed, e.items.filter((i) => i.embed && i.inner), p2, path, (c) => r.on(a, c)).sql})`);
    }
    let order = "", limit = "", offset = "";
    for (const [key, v] of params) {
      let k = key;
      if (prefix) { if (!k.startsWith(`${prefix}.`)) continue; k = k.slice(prefix.length + 1); }
      if (["select", "columns", "on_conflict"].includes(k)) continue;
      if (k === "order") {
        order = ` order by ${splitTop(v).map((o) => {
          const [, name, mods] = o.match(/^((?:[^.]|\.(?!asc|desc|nulls))+)(.*)$/);
          const fk = name.match(/^(\w+)\((\w+)\)$/);
          const expr = fk ? (() => { const r = relation(table, { embed: fk[1] }); return `(select o.${ident(fk[2])} from public.${ident(fk[1])} o where ${r.on(a, "o")} limit 1)`; })() : this.column(table, a, name).sql;
          return `${expr}${mods.includes(".desc") ? " desc" : ""}${mods.includes("nullsfirst") ? " nulls first" : mods.includes("nullslast") ? " nulls last" : ""}`;
        }).join(",")}`; continue;
      }
      if (k === "limit") { limit = ` limit ${Number(v)}`; continue; }
      if (k === "offset") { offset = ` offset ${Number(v)}`; continue; }
      if (k === "or" || k === "and") { where.push(this.logic(table, a, k, v)); continue; }
      if (k.includes(".") ) { if (embeds.some((e) => k.startsWith(`${e.alias}.`) || k.startsWith(`${e.embed}.`)) || !link) { if (embeds.some((e) => k.startsWith(`${e.alias}.`) || k.startsWith(`${e.embed}.`))) continue; } else continue; throw new ApiError(400, "PGRST108", `'${k}' is not an embedded resource`); }
      where.push(this.cond(table, a, k, v));
    }
    const body = `from public.${ident(table)} ${a}${where.length ? ` where ${where.join(" and ")}` : ""}`;
    return { sql: `select ${fields.map(([n, s]) => `${s} as ${ident(n)}`).join(", ") || "1 as one"} ${body}${order}${limit}${offset}`, body, alias: a };
  }
}

const count = async (table, items, params) => {
  const q = new Query(); const s = q.select(table, items, params.filter(([k]) => !["limit", "offset", "order"].includes(k)), "", null);
  return (await db.query(`select count(*)::int n from (${s.sql}) c`, q.params)).rows[0].n;
};
const write = (table, name, v) => { const u = cols.get(table).get(name).u; return v !== null && u.startsWith("json") ? JSON.stringify(v) : v; };

async function rest(req, url, body) {
  const table = decodeURIComponent(url.pathname.slice("/rest/v1/".length));
  const prefer = req.headers.prefer || "";
  let params = [...url.searchParams];
  if (table.startsWith("rpc/")) {
    const args = req.method === "GET" ? Object.fromEntries(params) : body ? JSON.parse(body) : {};
    const fn = table.slice(4); const keys = Object.keys(args);
    const meta = (await db.query(`select proretset s, prorettype::regtype::text t, proargnames n, proargtypes::regtype[]::text[] ty from pg_proc where proname=$1 and pronamespace='public'::regnamespace`, [fn])).rows[0];
    if (!meta) throw new ApiError(404, "PGRST202", `Could not find the function public.${fn}`);
    const types = Object.fromEntries((meta.n || []).map((n, i) => [n, meta.ty[i]]));
    const r = await db.query(`select * from public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} => $${i + 1}::${types[k] ?? "text"}`).join(",")})`, keys.map((k) => (types[k]?.startsWith("json") ? JSON.stringify(args[k]) : args[k])));
    return { status: 200, data: meta.s ? r.rows : meta.t === "void" ? null : r.rows[0]?.[fn] };
  }
  if (!cols.has(table)) throw new ApiError(404, "PGRST205", `Could not find the table 'public.${table}' in the schema cache`);
  const items = parseSelect(url.searchParams.get("select") || "*");
  let status = 200, rows = [], total = null;
  if (req.method === "GET" || req.method === "HEAD") {
    if (prefer.includes("count=")) total = await count(table, items, params);
    if (req.method === "GET") { const q = new Query(); rows = (await db.query(q.select(table, items, params, "", null).sql, q.params)).rows; }
  } else {
    const q = new Query(); let sql;
    const keyOf = pks.get(table);
    if (req.method === "POST") {
      const input = [JSON.parse(body)].flat(); const names = [...new Set(input.flatMap(Object.keys))];
      if (!input.length) return { status: 201, data: [] };
      for (const n of names) if (!cols.get(table).has(n)) throw new ApiError(400, "PGRST204", `Could not find the '${n}' column of '${table}'`);
      sql = `insert into public.${ident(table)} (${names.map(ident)}) values ${input.map((r) => `(${names.map((n) => (r[n] === undefined ? "default" : q.bind(write(table, n, r[n])))).join(",")})`).join(",")}`;
      if (prefer.includes("resolution=")) { const k = (url.searchParams.get("on_conflict")?.split(",") ?? keyOf); sql += ` on conflict (${k.map(ident)}) do ${prefer.includes("merge") ? `update set ${names.map((n) => `${ident(n)}=excluded.${ident(n)}`)}` : "nothing"}`; }
      status = 201;
    } else {
      const filters = params.filter(([k]) => !["select", "columns", "order", "limit"].includes(k));
      const w = q.select(table, keyOf.map((col) => ({ col })), filters, "", null);
      const match = `(${keyOf.map(ident)}) in (${w.sql})`;
      if (req.method === "PATCH") { const v = JSON.parse(body); const ns = Object.keys(v); for (const n of ns) if (!cols.get(table).has(n)) throw new ApiError(400, "PGRST204", `Could not find the '${n}' column of '${table}'`); sql = `update public.${ident(table)} set ${ns.map((n) => `${ident(n)}=${q.bind(write(table, n, v[n]))}`)} where ${match}`; }
      else sql = `delete from public.${ident(table)} where ${match}`;
    }
    const changed = (await db.query(`${sql} returning *`, q.params)).rows;
    if (!prefer.includes("return=representation")) return { status: status === 201 ? 201 : 204, data: null };
    if (req.method === "DELETE" || !items.some((i) => i.embed)) rows = changed.map((r) => (items.some((i) => i.col === "*") ? r : Object.fromEntries(items.map((i) => [i.alias || i.col, r[i.col]]))));
    else if (changed.length) { const q2 = new Query(); const only = [[keyOf[0], `in.(${changed.map((r) => `"${r[keyOf[0]]}"`)})`]]; rows = (await db.query(q2.select(table, items, only, "", null).sql, q2.params)).rows; }
  }
  if ((req.headers.accept || "").includes("vnd.pgrst.object")) {
    if (rows.length !== 1) throw new ApiError(406, "PGRST116", `JSON object requested, multiple (or no) rows returned: ${rows.length}`);
    return { status, data: rows[0] };
  }
  return { status, data: rows, range: `${rows.length ? `0-${rows.length - 1}` : "*"}/${total ?? "*"}` };
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function auth(req, url, body) {
  const path = url.pathname.slice("/auth/v1/".length);
  const now = Math.floor(Date.now() / 1000);
  const session = () => ({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ADMIN.id, email: ADMIN.email, role: "authenticated", aud: "authenticated", exp: now + 86400, iat: now, app_metadata: ADMIN.app_metadata, session_id: ADMIN.id })}.${b64("local")}`, token_type: "bearer", expires_in: 86400, expires_at: now + 86400, refresh_token: "local-preview", user: ADMIN });
  if (path === "token") {
    const v = JSON.parse(body || "{}");
    if (url.searchParams.get("grant_type") === "refresh_token" ? v.refresh_token === "local-preview" : v.email === ADMIN.email && v.password === LOCAL_PASSWORD) return { status: 200, data: session() };
    return { status: 400, data: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" } };
  }
  const token = (req.headers.authorization || "").split(".")[1];
  let sub; try { sub = JSON.parse(Buffer.from(token, "base64url")).sub; } catch {}
  if (path === "user" && sub === ADMIN.id) return { status: 200, data: ADMIN };
  if (path === "user") return { status: 401, data: { code: 401, error_code: "bad_jwt", msg: "not signed in" } };
  if (path === "logout") return { status: 204, data: null };
  return { status: 422, data: { error_code: "anonymous_provider_disabled", msg: "この確認用サーバーでは使えません" } };
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const cors = { "access-control-allow-origin": req.headers.origin === "http://localhost:3001" ? "http://localhost:3001" : "http://localhost:3002", "access-control-allow-headers": "*, authorization", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range" };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  let body = ""; for await (const c of req) body += c;
  let r;
  try {
    if (url.pathname.startsWith("/rest/v1/")) r = await rest(req, url, body);
    else if (url.pathname.startsWith("/auth/v1/")) r = auth(req, url, body);
    else r = { status: 404, data: { message: "この確認用サーバーでは使えません" } };
  } catch (e) {
    r = { status: e.status || 400, data: { code: e.code || "XX000", message: e.message, details: e.detail ?? null, hint: null } };
    if (e.code !== "PGRST116") console.error(`${req.method} ${decodeURIComponent(req.url)}\n  -> ${e.message}`);
  }
  res.writeHead(r.status, { ...cors, "content-type": "application/json; charset=utf-8", ...(r.range ? { "content-range": r.range } : {}) });
  res.end(r.data === null || req.method === "HEAD" ? undefined : JSON.stringify(r.data));
}).listen(PORT, "127.0.0.1", () => console.log(`確認用データベース: http://127.0.0.1:${PORT}`));
