import { PGlite } from '@electric-sql/pglite'
import fs from 'fs'

const db = new PGlite()
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) { pass++; console.log('  PASS', msg) } else { fail++; console.log('  FAIL', msg) } }

// --- Mock the bits of Supabase the schema relies on ---
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  create publication supabase_realtime;
`)
await db.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
console.log('Schema loaded OK')

const U = {}
for (const n of ['host', 'b', 'c', 'd', 'e', 'outsider']) {
  const id = crypto.randomUUID(); U[n] = id
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, $2)`, [id, JSON.stringify({ display_name: n })])
}
const as = async (who, sql, params = []) => {
  await db.exec(`reset role; select set_config('request.jwt.sub', '${U[who]}', false); set role authenticated;`)
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
const fails = async (who, sql, params) => { try { await as(who, sql, params); return false } catch { return true } }

console.log('\nProfiles')
ok((await db.query('select count(*)::int c from profiles where display_name is not null')).rows[0].c === 6, 'trigger created profiles with names')

console.log('\nGroups')
const g = (await as('host', `select * from create_group('Family Christmas', '🎄', 30, null, '2026-12-24')`)).rows[0]
ok(/^[A-HJKMNP-Z2-9]{6}$/.test(g.join_code), `join code looks right (${g.join_code})`)
for (const n of ['b', 'c', 'd', 'e']) await as(n, `select join_group($1)`, [g.join_code.toLowerCase()])
ok((await as('b', 'select count(*)::int c from group_members where group_id=$1', [g.id])).rows[0].c === 5, 'members joined with lowercase code')
ok((await as('outsider', 'select count(*)::int c from groups')).rows[0].c === 0, 'outsider cannot see the group')
ok(await fails('b', `update groups set name='hacked' where id=$1`, [g.id]) || (await db.query('select name from groups')).rows[0].name !== 'hacked', 'non-host cannot rename group')
ok(await fails('host', `update groups set status='revealed' where id=$1`, [g.id]), 'host cannot set status directly')
ok(await fails('b', `insert into group_members values ($1, $2)`, [g.id, U.outsider]), 'cannot insert members directly')

console.log('\nWishlist stars')
await as('b', `insert into wishlist_items (group_id, user_id, title, priority) values ($1, $2, 'Dream gift', 5)`, [g.id, U.b])
ok((await as('b', `select priority from wishlist_items where title = 'Dream gift'`)).rows[0]?.priority === 5, 'a 5-star wish can be saved')
ok(await fails('b', `insert into wishlist_items (group_id, user_id, title, priority) values ($1, $2, 'Too many', 6)`, [g.id, U.b]), '6 stars is rejected')
ok(await fails('c', `update wishlist_items set priority = 1 where title = 'Dream gift'`) || (await db.query(`select priority from wishlist_items where title = 'Dream gift'`)).rows[0].priority === 5, "someone else can't change your stars")
await as('b', `update wishlist_items set priority = 2 where title = 'Dream gift'`)
ok((await db.query(`select priority from wishlist_items where title = 'Dream gift'`)).rows[0].priority === 2, 'you can re-rate your own wish')

console.log('\nGroup details')
await as('host', `update groups set budget = 50, exchange_date = '2026-12-25' where id = $1`, [g.id])
ok((await db.query('select budget::int b from groups where id=$1', [g.id])).rows[0].b === 50, 'host can change budget and dates')
await as('b', `update groups set budget = 1 where id = $1`, [g.id])
ok((await db.query('select budget::int b from groups where id=$1', [g.id])).rows[0].b === 50, "members can't change budget")

console.log('\nExclusions + draw')
await as('host', `insert into exclusions (group_id, user_a, user_b) values ($1, $2, $3)`, [g.id, U.b, U.c])
ok(await fails('b', `insert into exclusions (group_id, user_a, user_b) values ($1, $2, $3)`, [g.id, U.d, U.e]), 'non-host cannot add exclusions')
ok(await fails('b', `select run_draw($1)`, [g.id]), 'non-host cannot draw')

let badDraws = 0
for (let i = 0; i < 40; i++) {
  await as('host', 'select run_draw($1)', [g.id])
  const rows = (await db.query('select giver_id, receiver_id from assignments where group_id=$1', [g.id])).rows
  const self = rows.some(r => r.giver_id === r.receiver_id)
  const excl = rows.some(r => (r.giver_id === U.b && r.receiver_id === U.c) || (r.giver_id === U.c && r.receiver_id === U.b))
  const uniq = new Set(rows.map(r => r.receiver_id)).size === 5
  if (self || excl || !uniq || rows.length !== 5) badDraws++
  if (i < 39) await as('host', 'select undo_draw($1)', [g.id])
}
ok(badDraws === 0, '40 draws: no self-picks, exclusion respected, everyone receives once')

console.log('\nPrivacy of assignments')
for (const n of ['host', 'b', 'c', 'd', 'e']) {
  const r = (await as(n, 'select * from assignments')).rows
  ok(r.length === 1 && r[0].giver_id === U[n], `${n} sees only their own pairing`)
}
ok((await as('outsider', 'select count(*)::int c from assignments')).rows[0].c === 0, 'outsider sees no pairings')
ok(await fails('b', `update assignments set receiver_id=$1`, [U.b]), 'cannot change who you drew')
await as('b', `update assignments set gift_status='ready'`)
const prog = (await as('host', 'select * from group_progress($1)', [g.id])).rows[0]
ok(prog.total === 5 && prog.ready === 1, `host sees totals only (${prog.ready}/${prog.total} ready)`)
ok(await fails('outsider', `select join_group($1)`, [g.join_code]), 'cannot join after the draw')

console.log('\nAnonymous chat')
const bAssign = (await as('b', 'select * from assignments')).rows[0]
const receiver = Object.keys(U).find(k => U[k] === bAssign.receiver_id)
await as('b', `insert into messages (assignment_id, sender_role, body) values ($1, 'santa', 'What size are you?')`, [bAssign.id])
const thread = (await as(receiver, 'select my_santa_thread($1) t', [g.id])).rows[0].t
ok(thread === bAssign.id, `${receiver} finds their Santa's thread without learning who`)
await as(receiver, `insert into messages (assignment_id, sender_role, body) values ($1, 'giftee', 'Medium!')`, [thread])
ok((await as(receiver, 'select count(*)::int c from messages where assignment_id=$1', [thread])).rows[0].c === 2, 'giftee reads both messages')
ok(await fails(receiver, `insert into messages (assignment_id, sender_role, body) values ($1, 'santa', 'fake')`, [thread]), 'giftee cannot pretend to be the santa')
ok((await as(receiver, 'select count(*)::int c from assignments where id=$1', [thread])).rows[0].c === 0, 'giftee cannot read the Santa’s assignment row')
const third = ['host', 'c', 'd', 'e'].find(n => n !== receiver && U[n] !== bAssign.giver_id)
ok((await as(third, 'select count(*)::int c from messages where assignment_id=$1', [thread])).rows[0].c === 0, `${third} cannot read someone else's chat`)

console.log('\nBig reveal')
ok(await fails('b', 'select unlock_reveal($1)', [g.id]), 'non-host cannot unlock reveal')
await as('host', 'select unlock_reveal($1)', [g.id])
const mine = (await as(receiver, 'select giver_id from assignments where receiver_id = auth.uid()')).rows
ok(mine.length === 1 && mine[0].giver_id === U.b, `after reveal, ${receiver} can see b was their Santa`)

console.log('\nDelete group (2-step)')
ok(await fails('host', `select delete_group($1, 'Family')`, [g.id]), 'wrong name refuses to delete')
ok(await fails('b', `select delete_group($1, 'Family Christmas')`, [g.id]), 'non-host cannot delete')
await as('host', `select delete_group($1, ' family christmas ')`, [g.id])
ok((await db.query('select count(*)::int c from groups')).rows[0].c === 0 && (await db.query('select count(*)::int c from messages')).rows[0].c === 0, 'correct name deletes group and everything in it')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
