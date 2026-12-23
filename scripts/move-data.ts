import { randomInt } from 'node:crypto';
import { Client } from 'pg';
import { databaseErrorCode } from '../server/shared/error-scrub';

class MoveRefused extends Error {}

const USED_WEATHER = `
  select player_id from app_auth.player_grants where rule = 'weather.access'
  union
  select player_id from weather.favorites`;

const TABLES = [
    {
        name: 'weather.places',
        target: 'weather.places',
        columns: `id, osm_type, osm_id, name, class, type, lat, lon, source, created_at`,
        source: `select id, osm_type, osm_id, name, class, type, lat, lon, source, created_at from weather.places`,
    },
    {
        name: 'auth.players',
        target: 'auth.players',
        columns: `id, email, "emailVerified", name, image, "createdAt", "updatedAt"`,
        source: `select id, email, email_verified as "emailVerified", name, avatar_url as image,
        created_at as "createdAt", updated_at as "updatedAt"
      from app_auth.players where id in (${USED_WEATHER})`,
    },
    {
        name: 'weather.favorites',
        target: 'weather.favorites',
        columns: `player_id, place_id, created_at`,
        source: `select player_id, place_id, created_at from weather.favorites`,
    },
];

const TARGET_TABLES = [
    ...TABLES.map((table) => table.target),
    'auth.accounts',
    'auth.sessions',
    'auth.verifications',
];

async function readRows(client: Client, query: string) {
    const result = await client.query<{ row: string }>(
        `select to_jsonb(t)::text as row from (${query}) t`,
    );
    return result.rows.map(({ row }) => row).sort();
}

async function begin(client: Client, mode: string) {
    await client.query(`begin ${mode}`);
    await client.query("set local timezone = 'UTC'");
    await client.query("set local datestyle = 'ISO'");
    await client.query('set local extra_float_digits = 1');
}

async function assertDifferentDatabases(source: Client, target: Client) {
    const key = [randomInt(2 ** 31 - 1), randomInt(2 ** 31 - 1)];
    await target.query('select pg_advisory_xact_lock($1, $2)', key);
    const seen = await source.query(
        `select 1 from pg_locks where locktype = 'advisory' and classid = $1::int::oid and objid = $2::int::oid
       and database = (select oid from pg_database where datname = current_database())`,
        key,
    );
    if (seen.rowCount) throw new MoveRefused('拒絕執行:來源和目的地是同一個資料庫');
}

async function assertTargetEmpty(target: Client) {
    for (const table of TARGET_TABLES) {
        const found = await target.query(`select 1 from ${table} limit 1`);
        if (found.rowCount) throw new MoveRefused(`停止:目的地的 ${table} 不是空的`);
    }
}

async function assertFavoritesHavePlayers(source: Client) {
    const result = await source.query<{ count: string }>(
        `select count(*) from weather.favorites f
       where not exists (select 1 from app_auth.players p where p.id = f.player_id)`,
    );
    const count = Number(result.rows[0]!.count);
    if (count > 0) throw new MoveRefused(`停止:有 ${count} 筆收藏指到不存在的帳號`);
}

async function move(source: Client, target: Client, dryRun: boolean) {
    await begin(source, 'isolation level repeatable read, read only');
    await begin(target, dryRun ? 'read only' : '');
    await assertDifferentDatabases(source, target);
    if (!dryRun) await target.query(`lock table ${TARGET_TABLES.join(', ')} in exclusive mode`);
    await assertTargetEmpty(target);
    await assertFavoritesHavePlayers(source);

    if (dryRun) {
        for (const table of TABLES) {
            console.log(`${table.name}:會搬 ${(await readRows(source, table.source)).length} 筆`);
        }
        console.log('只看不寫:目的地沒有任何寫入');
        return;
    }

    const moved: { table: (typeof TABLES)[number]; rows: string[] }[] = [];
    for (const table of TABLES) {
        const rows = await readRows(source, table.source);
        await target.query(
            `insert into ${table.target} (${table.columns})
         select ${table.columns} from jsonb_populate_recordset(null::${table.target}, $1::jsonb)`,
            [`[${rows.join(',')}]`],
        );
        moved.push({ table, rows });
    }

    let failed = false;
    for (const { table, rows } of moved) {
        const written = await readRows(target, `select ${table.columns} from ${table.target}`);
        const sameCount = written.length === rows.length;
        const sameContent = sameCount && written.every((row, index) => row === rows[index]);
        failed ||= !sameContent;
        const verdict = sameContent ? '內容相同' : sameCount ? '內容不符' : '筆數不符';
        console.log(`${table.name}:來源 ${rows.length} 筆,目的地 ${written.length} 筆,${verdict}`);
    }
    if (failed) throw new MoveRefused('停止:核對沒過');

    await target.query('commit');
    console.log('完成:全部搬完並核對通過');
}

async function main() {
    const args = process.argv.slice(2);
    if (args.some((arg) => arg !== '--dry-run')) throw new MoveRefused('只接受 --dry-run 這個參數');
    const sourceUrl = process.env.MIGRATE_SOURCE_DATABASE_URL;
    const targetUrl = process.env.MIGRATE_TARGET_DATABASE_URL;
    if (!sourceUrl || !targetUrl) {
        throw new MoveRefused(
            '要同時設定 MIGRATE_SOURCE_DATABASE_URL 和 MIGRATE_TARGET_DATABASE_URL',
        );
    }
    const source = new Client({ connectionString: sourceUrl });
    const target = new Client({ connectionString: targetUrl });
    source.on('error', () => {});
    target.on('error', () => {});
    try {
        await source.connect();
        await target.connect();
        await move(source, target, args.includes('--dry-run'));
    } finally {
        await Promise.allSettled([source.end(), target.end()]);
    }
}

try {
    await main();
} catch (error) {
    console.error(
        error instanceof MoveRefused
            ? error.message
            : `失敗,什麼都沒寫入。錯誤代碼 ${databaseErrorCode(error)}`,
    );
    process.exitCode = 1;
}
