import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const adminUrl = process.env.DATABASE_URL!;
const names = ['move_real_source_test', 'move_real_target_test'] as const;
const [sourceUrl, targetUrl] = names.map((name) =>
    Object.assign(new URL(adminUrl), { pathname: `/${name}` }).toString(),
) as [string, string];

const WITH_ACCESS = '11111111-1111-4111-8111-111111111111';
const FAVORITE_ONLY = '33333333-3333-4333-8333-333333333333';
const UNUSED = '44444444-4444-4444-8444-444444444444';

async function withClient<T>(url: string, work: (client: Client) => Promise<T>) {
    const client = new Client({ connectionString: url });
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

const rowsOf = (url: string, query: string) =>
    sql(url, `select to_jsonb(t)::text as row from (${query}) t order by 1`);

function pnpm(script: string, args: string[] = []) {
    const result = spawnSync('pnpm', ['--silent', script, ...args], {
        cwd: root,
        env: {
            ...process.env,
            MIGRATE_SOURCE_DATABASE_URL: sourceUrl,
            MIGRATE_TARGET_DATABASE_URL: targetUrl,
        },
        encoding: 'utf8',
        timeout: 60_000,
    });
    return { status: result.status, lines: `${result.stdout}${result.stderr}`.trim().split('\n') };
}

beforeAll(async () => {
    for (const name of names) {
        await sql(adminUrl, `drop database if exists ${name} with (force)`);
        await sql(adminUrl, `create database ${name}`);
    }
    await withClient(sourceUrl, (client) =>
        migrate(drizzle(client), { migrationsFolder: resolve(root, '../parker-api/drizzle') }),
    );
    await sql(
        sourceUrl,
        `insert into app_auth.players (id, email, name, email_verified, avatar_url, created_at, updated_at) values
       ('${WITH_ACCESS}', 'access@example.test', 'access', true, 'https://example.test/a.png',
        '2025-01-02 03:04:05.123456+08', '2025-02-03 04:05:06.654321+00'),
       ('${FAVORITE_ONLY}', 'favorite@example.test', 'favorite', false, null,
        '2025-01-02 03:04:05.000001+00', '2025-02-03 04:05:06.999999+00'),
       ('${UNUSED}', 'unused@example.test', 'unused', true, null, now(), now());
     insert into app_auth.player_grants (id, player_id, rule) values
       (gen_random_uuid(), '${WITH_ACCESS}', 'weather.access'),
       (gen_random_uuid(), '${UNUSED}', 'catCare.access');
     insert into weather.places (id, osm_type, osm_id, name, class, type, lat, lon, source, created_at) values
       ('p1', 'node', '1', '台北', 'place', 'city', 25.033964123456789, 121.564468, 'nominatim',
        '2025-03-04 05:06:07.000001+00');
     insert into weather.favorites (player_id, place_id, created_at) values
       ('${FAVORITE_ONLY}', 'p1', '2025-04-05 06:07:08.111222+00');`,
    );
});

afterAll(async () => {
    for (const name of names) await sql(adminUrl, `drop database if exists ${name} with (force)`);
});

describe('從 parker-api 實際的表結構搬資料', () => {
    it('照順序跑 migration、只看不寫、正式搬,內容跟來源相同', async () => {
        expect(pnpm('db:migrate:target')).toEqual({ status: 0, lines: ['migration 完成'] });
        expect(pnpm('db:move', ['--dry-run'])).toEqual({
            status: 0,
            lines: [
                'weather.places:會搬 1 筆',
                'auth.players:會搬 2 筆',
                'weather.favorites:會搬 1 筆',
                '只看不寫:目的地沒有任何寫入',
            ],
        });
        expect(await sql(targetUrl, 'select id from auth.players')).toEqual([]);

        expect(pnpm('db:move')).toEqual({
            status: 0,
            lines: [
                'weather.places:來源 1 筆,目的地 1 筆,內容相同',
                'auth.players:來源 2 筆,目的地 2 筆,內容相同',
                'weather.favorites:來源 1 筆,目的地 1 筆,內容相同',
                '完成:全部搬完並核對通過',
            ],
        });

        for (const table of ['weather.places', 'weather.favorites']) {
            expect(await rowsOf(targetUrl, `select * from ${table}`)).toEqual(
                await rowsOf(sourceUrl, `select * from ${table}`),
            );
        }
        expect(
            await rowsOf(
                targetUrl,
                `select id, email, "emailVerified" as email_verified, name, image as avatar_url,
           "createdAt" as created_at, "updatedAt" as updated_at from auth.players`,
            ),
        ).toEqual(
            await rowsOf(
                sourceUrl,
                `select id, email, email_verified, name, avatar_url, created_at, updated_at
           from app_auth.players where id <> '${UNUSED}'`,
            ),
        );
    });
});
