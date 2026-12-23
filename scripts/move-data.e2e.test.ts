import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const adminUrl = process.env.DATABASE_URL!;
const urlOf = (name: string) =>
    Object.assign(new URL(adminUrl), { pathname: `/${name}` }).toString();
const names = ['move_source_test', 'move_target_test', 'move_migrate_test'] as const;
const [sourceUrl, targetUrl, migrateUrl] = names.map(urlOf) as [string, string, string];

const BOTH = '11111111-1111-4111-8111-111111111111';
const ACCESS_ONLY = '22222222-2222-4222-8222-222222222222';
const FAVORITE_ONLY = '33333333-3333-4333-8333-333333333333';
const UNUSED = '44444444-4444-4444-8444-444444444444';

const SOURCE_SCHEMA = `
  create schema app_auth;
  create schema weather;
  create table app_auth.players (id uuid primary key, email text not null unique, name text not null,
    email_verified boolean not null default false, avatar_url text,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now());
  create table app_auth.player_grants (player_id uuid not null references app_auth.players(id), rule text not null);
  create table app_auth.sessions (id text primary key, user_id uuid not null);
  create table weather.places (id text primary key, osm_type text, osm_id text, name text not null, class text,
    type text, lat double precision not null, lon double precision not null, source text not null,
    created_at timestamptz not null default now());
  create table weather.favorites (player_id uuid not null, place_id text not null references weather.places(id),
    created_at timestamptz not null default now(), primary key (player_id, place_id));`;

const player = (id: string, label: string) =>
    `('${id}', '${label}@example.test', '${label}', true, null, '2025-01-02 03:04:05.123456+08', '2025-02-03 04:05:06.654321+00')`;

const SOURCE_DATA = `
  insert into app_auth.players values ${player(BOTH, 'both')}, ${player(ACCESS_ONLY, 'access')},
    ${player(FAVORITE_ONLY, 'favorite')}, ${player(UNUSED, 'unused')};
  insert into app_auth.player_grants values ('${BOTH}', 'weather.access'), ('${ACCESS_ONLY}', 'weather.access'),
    ('${UNUSED}', 'catCare.access');
  insert into app_auth.sessions values ('s1', '${BOTH}');
  insert into weather.places values
    ('p1', 'node', '1', '台北', 'place', 'city', 25.033964123456789, 121.564468, 'nominatim', '2025-03-04 05:06:07.000001+00'),
    ('p2', null, null, '高雄', null, null, -0.1, 0.30000000000000004, 'manual', '2025-03-04 05:06:07.999999+00');
  insert into weather.favorites values ('${BOTH}', 'p1', '2025-04-05 06:07:08.111222+00'),
    ('${FAVORITE_ONLY}', 'p2', '2025-04-05 06:07:08.333444+00');`;

const SNAPSHOTS = {
    source: [
        'app_auth.players',
        'app_auth.player_grants',
        'app_auth.sessions',
        'weather.places',
        'weather.favorites',
    ],
    target: [
        'auth.players',
        'auth.accounts',
        'auth.sessions',
        'auth.verifications',
        'weather.places',
        'weather.favorites',
    ],
};

async function withClient<T>(url: string, work: (client: pg.Client) => Promise<T>) {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    try {
        await client.query("set timezone = 'UTC'");
        return await work(client);
    } finally {
        await client.end();
    }
}

const sql = (url: string, text: string) =>
    withClient(url, async (client) => (await client.query(text)).rows);

const snapshot = (url: string, tables: string[]) =>
    withClient(url, async (client) => {
        const result: Record<string, string[]> = {};
        for (const table of tables) {
            const { rows } = await client.query(
                `select to_jsonb(t)::text as row from ${table} t order by 1`,
            );
            result[table] = rows.map(({ row }) => row);
        }
        return result;
    });

function run(script: string, env: Record<string, string>, args: string[] = []) {
    const clean = {
        ...process.env,
        MIGRATE_SOURCE_DATABASE_URL: '',
        MIGRATE_TARGET_DATABASE_URL: '',
        ...env,
    };
    return new Promise<{ code: number; output: string }>((done) => {
        execFile(
            resolve(ROOT, 'node_modules/.bin/tsx'),
            [resolve(ROOT, 'scripts', script), ...args],
            { env: clean, cwd: ROOT },
            (error, stdout, stderr) =>
                done({ code: error ? Number(error.code) : 0, output: stdout + stderr }),
        );
    });
}

const move = (args: string[] = [], source = sourceUrl, target = targetUrl) =>
    run(
        'move-data.ts',
        { MIGRATE_SOURCE_DATABASE_URL: source, MIGRATE_TARGET_DATABASE_URL: target },
        args,
    );

const emptyTarget = async () => Object.values(await snapshot(targetUrl, SNAPSHOTS.target)).flat();

function expectNoSecrets(output: string) {
    expect(output).not.toMatch(/postgres(ql)?:\/\/|@example\.test|both|台北|localhost/);
}

async function recreate(name: string) {
    await sql(adminUrl, `drop database if exists ${name} with (force)`);
    await sql(adminUrl, `create database ${name}`);
}

beforeAll(async () => {
    for (const name of names) await recreate(name);
    await sql(sourceUrl, SOURCE_SCHEMA);
    expect((await run('migrate-target.ts', { MIGRATE_TARGET_DATABASE_URL: targetUrl })).code).toBe(
        0,
    );
});

beforeEach(async () => {
    await sql(sourceUrl, 'drop schema app_auth cascade; drop schema weather cascade');
    await sql(sourceUrl, SOURCE_SCHEMA + SOURCE_DATA);
    await sql(
        targetUrl,
        `truncate ${SNAPSHOTS.target.join(', ')} cascade; drop schema if exists fault cascade`,
    );
});

afterAll(async () => {
    for (const name of names) await sql(adminUrl, `drop database if exists ${name} with (force)`);
});

async function addFault(table: string, body: string) {
    await sql(
        targetUrl,
        `create schema fault;
     create function fault.run() returns trigger language plpgsql as $$ begin ${body} end $$;
     create trigger fault before insert on ${table} for each row execute function fault.run();`,
    );
}

describe('搬資料', () => {
    it('每張表的內容、時間、編號都相同,只搬用過 weather 的帳號,來源不變', async () => {
        const before = await snapshot(sourceUrl, SNAPSHOTS.source);
        const { code, output } = await move();

        expect(output).toContain('weather.places:來源 2 筆,目的地 2 筆,內容相同');
        expect(output).toContain('auth.players:來源 3 筆,目的地 3 筆,內容相同');
        expect(output).toContain('weather.favorites:來源 2 筆,目的地 2 筆,內容相同');
        expect(code).toBe(0);
        expectNoSecrets(output);

        const after = await snapshot(targetUrl, SNAPSHOTS.target);
        expect(after['weather.places']).toEqual(before['weather.places']);
        expect(after['weather.favorites']).toEqual(before['weather.favorites']);
        const players = await sql(
            targetUrl,
            `select id, email, name, "createdAt"::text as created, "updatedAt"::text as updated from auth.players order by id`,
        );
        expect(players.map((row) => row.id)).toEqual([BOTH, ACCESS_ONLY, FAVORITE_ONLY]);
        expect(players[0]).toEqual({
            id: BOTH,
            email: 'both@example.test',
            name: 'both',
            created: '2025-01-01 19:04:05.123456+00',
            updated: '2025-02-03 04:05:06.654321+00',
        });
        expect([after['auth.sessions'], after['auth.accounts']]).toEqual([[], []]);
        expect(await snapshot(sourceUrl, SNAPSHOTS.source)).toEqual(before);
    });

    it('只看不寫:印出每張表會搬幾筆,目的地沒有寫入', async () => {
        const { code, output } = await move(['--dry-run']);
        expect(output).toContain('weather.places:會搬 2 筆');
        expect(output).toContain('auth.players:會搬 3 筆');
        expect(output).toContain('weather.favorites:會搬 2 筆');
        expect(code).toBe(0);
        expectNoSecrets(output);
        expect(await emptyTarget()).toEqual([]);
    });

    it('來源用唯讀、同一個快照的交易開', async () => {
        await sql(
            sourceUrl,
            `alter table weather.places rename to places_base;
       create view weather.places as select id, osm_type, osm_id,
         current_setting('transaction_read_only') || ' ' || current_setting('transaction_isolation') as name,
         class, type, lat, lon, source, created_at from weather.places_base;`,
        );
        expect((await move()).code).toBe(0);
        expect(await sql(targetUrl, 'select distinct name from weather.places')).toEqual([
            { name: 'on repeatable read' },
        ]);
    });

    it.each([
        ['筆數不對', 'weather.favorites', 'return null;', '筆數不符'],
        ['內容不對', 'weather.places', "new.name := 'changed'; return new;", '內容不符'],
        [
            '寫到一半出錯',
            'weather.favorites',
            "raise exception 'both@example.test';",
            '錯誤代碼 P0001',
        ],
    ])('%s 時停下來,目的地什麼都沒留下', async (_name, table, body, message) => {
        await addFault(table, body);
        const { code, output } = await move();
        expect(output).toContain(message);
        expect(code).not.toBe(0);
        expectNoSecrets(output);
        expect(await emptyTarget()).toEqual([]);
    });

    it.each([
        [
            'weather.places',
            `insert into weather.places (id, name, lat, lon, source) values ('x', 'x', 0, 0, 'x')`,
        ],
        [
            'auth.players',
            `insert into auth.players (id, email, name) values ('${UNUSED}', 'x@x.test', 'x')`,
        ],
        [
            'auth.verifications',
            `insert into auth.verifications (id, identifier, value, "expiresAt") values ('v', 'i', 'v', now())`,
        ],
    ])('目的地的 %s 不是空的就停下來', async (table, insert) => {
        await sql(targetUrl, insert);
        const before = await snapshot(targetUrl, SNAPSHOTS.target);
        for (const args of [[], ['--dry-run']]) {
            const { code, output } = await move(args);
            expect(output).toContain(`目的地的 ${table} 不是空的`);
            expect(code).not.toBe(0);
        }
        expect(await snapshot(targetUrl, SNAPSHOTS.target)).toEqual(before);
    });

    it('收藏指到的帳號不存在就停下來', async () => {
        await sql(
            sourceUrl,
            `insert into weather.favorites values ('99999999-9999-4999-8999-999999999999', 'p1')`,
        );
        const { code, output } = await move();
        expect(output).toContain('有 1 筆收藏指到不存在的帳號');
        expect(code).not.toBe(0);
        expect(await emptyTarget()).toEqual([]);
    });

    it('來源和目的地是同一個資料庫時拒絕執行,連線字串寫法不同也一樣', async () => {
        const before = await snapshot(sourceUrl, SNAPSHOTS.source);
        const alias = new URL(sourceUrl);
        alias.hostname = alias.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
        const { code, output } = await move([], sourceUrl, alias.toString());
        expect(output).toContain('同一個資料庫');
        expect(code).not.toBe(0);
        expectNoSecrets(output);
        expect(await snapshot(sourceUrl, SNAPSHOTS.source)).toEqual(before);
    });

    it('連不上、沒設定、打錯參數都不是 0,也不印連線字串', async () => {
        for (const result of [
            await move([], sourceUrl, urlOf('move_no_such_database')),
            await move([], ''),
            await move(['--dryrun']),
        ]) {
            expect(result.code).not.toBe(0);
            expectNoSecrets(result.output);
        }
        expect(await emptyTarget()).toEqual([]);
    });

    it('搬到一半來源有新的寫入,搬過去的仍是同一個時間點的資料', async () => {
        await addFault('weather.places', 'perform pg_advisory_xact_lock(217); return new;');
        const running = await withClient(targetUrl, async (blocker) => {
            await blocker.query('select pg_advisory_lock(217)');
            const pending = move();
            await vi.waitFor(
                async () => {
                    const waiting = await blocker.query(
                        "select 1 from pg_locks where locktype = 'advisory' and not granted",
                    );
                    expect(waiting.rowCount).toBe(1);
                },
                { timeout: 15_000, interval: 100 },
            );
            await sql(
                sourceUrl,
                `insert into weather.places (id, name, lat, lon, source) values ('p3', 'late', 1, 1, 'manual');
         insert into weather.favorites values ('${UNUSED}', 'p3');`,
            );
            await blocker.query('select pg_advisory_unlock(217)');
            return pending;
        });
        expect(running.output).toContain('weather.favorites:來源 2 筆,目的地 2 筆,內容相同');
        expect(running.output).toContain('auth.players:來源 3 筆,目的地 3 筆,內容相同');
        expect(running.code).toBe(0);
    });

    it('帳號的每個欄位都跟來源相同,含頭像和 Email 驗證狀態,輸出只有筆數和結果', async () => {
        await sql(
            sourceUrl,
            `update app_auth.players set avatar_url = 'https://example.test/avatar.png', email_verified = false
       where id = '${FAVORITE_ONLY}'`,
        );
        const { code, output } = await move();
        expect(output.trim().split('\n')).toEqual([
            'weather.places:來源 2 筆,目的地 2 筆,內容相同',
            'auth.players:來源 3 筆,目的地 3 筆,內容相同',
            'weather.favorites:來源 2 筆,目的地 2 筆,內容相同',
            '完成:全部搬完並核對通過',
        ]);
        expect(code).toBe(0);

        const fields = (row: string) =>
            `select to_jsonb(t)::text as row from (${row}) t order by 1`;
        const expected = await sql(
            sourceUrl,
            fields(`select id, email, email_verified, name, avatar_url, created_at, updated_at
        from app_auth.players where id <> '${UNUSED}'`),
        );
        const written = await sql(
            targetUrl,
            fields(`select id, email, "emailVerified" as email_verified, name, image as avatar_url,
          "createdAt" as created_at, "updatedAt" as updated_at from auth.players`),
        );
        expect(written).toEqual(expected);
        expect(
            await sql(
                targetUrl,
                `select image, "emailVerified" from auth.players where id = '${FAVORITE_ONLY}'`,
            ),
        ).toEqual([{ image: 'https://example.test/avatar.png', emailVerified: false }]);
    });

    it('搬過來的人用 parker 登入,看得到原本的收藏', async () => {
        expect((await move()).code).toBe(0);
        process.env.DATABASE_URL = targetUrl;
        const { default: app } = await import('../server/app');
        const { pool } = await import('../server/shared/db');
        vi.stubGlobal('fetch', async (input: string | URL | Request) =>
            Response.json(
                String(input instanceof Request ? input.url : input).endsWith('/token')
                    ? { access_token: 'test-access-token', token_type: 'Bearer', expires_in: 60 }
                    : { sub: BOTH, email: 'both@example.test', name: 'both' },
            ),
        );
        try {
            const base = '/api/v1/weather';
            const origin = 'http://localhost:3004';
            const cookiesOf = (response: Response) =>
                response.headers
                    .getSetCookie()
                    .map((cookie) => cookie.split(';')[0])
                    .join('; ');
            const started = await app.request(`${base}/auth/sign-in/social`, {
                method: 'POST',
                headers: { origin, 'content-type': 'application/json' },
                body: JSON.stringify({ provider: 'parker', callbackURL: '/' }),
            });
            const state = new URL(((await started.json()) as { url: string }).url).searchParams.get(
                'state',
            );
            const callback = await app.request(
                `${base}/auth/callback/parker?code=test-code&state=${state}`,
                {
                    headers: { cookie: cookiesOf(started) },
                },
            );
            const favorites = await app.request(`${base}/favorites`, {
                headers: { cookie: cookiesOf(callback) },
            });

            expect(favorites.status).toBe(200);
            expect(
                ((await favorites.json()) as { favorites: { id: string }[] }).favorites.map(
                    ({ id }) => id,
                ),
            ).toEqual(['p1']);
            expect(await sql(targetUrl, `select "userId" from auth.sessions`)).toEqual([
                { userId: BOTH },
            ]);
            expect(await sql(targetUrl, 'select count(*)::int as count from auth.players')).toEqual(
                [{ count: 3 }],
            );
        } finally {
            vi.unstubAllGlobals();
            await pool.end();
        }
    });
});

describe('正式用的 migration', () => {
    it('沒指定目的地就拒絕,即使有 DATABASE_URL', async () => {
        const { code, output } = await run('migrate-target.ts', { DATABASE_URL: migrateUrl });
        expect(output).toContain('沒有設定 MIGRATE_TARGET_DATABASE_URL');
        expect(code).not.toBe(0);
        expect(
            await sql(
                migrateUrl,
                "select 1 from pg_namespace where nspname in ('auth', 'weather', 'drizzle')",
            ),
        ).toEqual([]);
    });

    it('指定時跑完所有 migration,重跑不出錯,輸出沒有連線字串', async () => {
        for (let round = 0; round < 2; round += 1) {
            const { code, output } = await run('migrate-target.ts', {
                MIGRATE_TARGET_DATABASE_URL: migrateUrl,
            });
            expect(output).toContain('migration 完成');
            expect(code).toBe(0);
            expectNoSecrets(output);
        }
        expect(
            await sql(
                migrateUrl,
                'select count(*)::int as count from drizzle.__drizzle_migrations',
            ),
        ).toEqual([{ count: 2 }]);
        expect(await sql(migrateUrl, 'select 1 from weather.favorites')).toEqual([]);
    });
});
