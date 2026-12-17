#!/usr/bin/env node
/**
 * Berikan hadiah premium untuk pemenang Marathon yang sudah dibekukan.
 *
 * Sebelumnya langkah ini manual: admin harus klik "Grant" satu per satu di
 * dashboard. Sekarang cron memberikannya otomatis setelah masa tenggang,
 * supaya admin masih sempat membatalkan (void) kalau ada kesalahan data.
 *
 * Sifat:
 *  - Idempoten: hanya menyentuh baris berstatus `pending`, dan tiap baris
 *    dikunci `for update skip locked` di dalam transaksi sendiri.
 *  - Atomik per pemenang: premium + status + notifikasi commit bersamaan, jadi
 *    tidak ada hadiah yang diberikan tanpa status ikut berubah.
 *  - `granted_by` dibiarkan NULL sebagai penanda "diberikan sistem".
 *
 *   node --env-file=.env.local scripts/marathon-grant.mjs
 *   node --env-file=.env.local scripts/marathon-grant.mjs --dry-run
 */
import pg from "pg";

const GRACE_MINUTES = Number(process.env.MARATHON_GRANT_GRACE_MINUTES ?? 10) || 0;
const BATCH_LIMIT = 100;
const DRY_RUN = process.argv.includes("--dry-run");

const connectionString = process.env.SOCIAL_DATABASE_URL;
if (!connectionString) {
  console.error("[marathon-grant] SOCIAL_DATABASE_URL tidak di-set");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString, application_name: "marathon-grant" });

const summary = { granted: 0, skipped: 0, failed: 0, days: 0, shards: 0 };

function marathonShardsFor(periodType, rank) {
  const r = Number(rank);
  if (periodType === "monthly") {
    if (r === 1) return 600;
    if (r === 2) return 400;
    if (r === 3) return 250;
    return 0;
  }
  if (r === 1) return 250;
  if (r === 2) return 150;
  if (r === 3) return 100;
  return 0;
}

/**
 * Ambil satu pemenang pending dan berikan hadiahnya.
 * Return true kalau benar-benar ada yang diproses.
 */
async function grantOne() {
  const client = await pool.connect();
  try {
    await client.query("begin");

    const { rows } = await client.query(
      `select id, user_id, username, rank, period_type, period_key, premium_days
         from marathon_winners
        where status = 'pending'
          and created_at <= now() - ($1::int * interval '1 minute')
        order by created_at asc, id asc
        limit 1
        for update skip locked`,
      [GRACE_MINUTES],
    );

    const winner = rows[0];
    if (!winner) {
      await client.query("rollback");
      return false;
    }

    let premiumUntil = null;
    const days = Math.max(0, Math.floor(Number(winner.premium_days) || 0));
    if (days > 0) {
      const res = await client.query(
        `update social_profiles
            set is_premium = true,
                premium_until = greatest(coalesce(premium_until, now()), now())
                                + ($2::int * interval '1 day'),
                premium_source = 'marathon',
                updated_at = now()
          where user_id = $1
          returning premium_until`,
        [winner.user_id, days],
      );
      premiumUntil = res.rows[0]?.premium_until ?? null;
      if (!res.rowCount) {
        // Profil belum ada (user belum pernah buka profil publik) — jangan
        // tandai granted, biar dicoba lagi pada cron berikutnya.
        throw new Error(`profil ${winner.user_id} tidak ditemukan`);
      }
    }

    // Bonus Shards otomatis & idempoten untuk Juara 1-3 Marathon (Mingguan & Bulanan)
    const shardsBonus = marathonShardsFor(winner.period_type, winner.rank);
    let shardsAwarded = 0;
    if (shardsBonus > 0) {
      await client.query(
        "insert into reward_wallets (user_id) values ($1) on conflict do nothing",
        [winner.user_id],
      );
      const ledgerRes = await client.query(
        `insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
         values ($1, $2, 'marathon_reward', 'marathon', $3, $4)
         on conflict (idempotency_key) do nothing
         returning id`,
        [
          winner.user_id,
          shardsBonus,
          `${winner.period_type}:${winner.period_key}:#${winner.rank}`,
          `marathon_shards:${winner.id}`,
        ],
      );
      if (ledgerRes.rowCount) {
        await client.query(
          `update reward_wallets
              set balance = reward_wallets.balance + $2,
                  lifetime_earned = reward_wallets.lifetime_earned + $2,
                  updated_at = now()
            where user_id = $1`,
          [winner.user_id, shardsBonus],
        );
        shardsAwarded = shardsBonus;
      }
    }

    await client.query(
      `update marathon_winners
          set status = 'granted', granted_at = now(), granted_by = null
        where id = $1`,
      [winner.id],
    );

    try {
      await client.query(
        `insert into social_notifications (user_id, actor_name, type, slug, chapter, target_id)
         values ($1, 'Marathon', 'premium_reward', '/marathon', $2, $3)`,
        [winner.user_id, String(winner.rank), String(winner.id)],
      );
    } catch (notifyError) {
      // Notifikasi gagal tidak boleh membatalkan hadiah yang sudah sah.
      console.error(`[marathon-grant] notifikasi #${winner.id} gagal: ${notifyError.message}`);
    }

    if (DRY_RUN) {
      await client.query("rollback");
    } else {
      await client.query("commit");
    }

    summary.granted += 1;
    summary.days += days;
    summary.shards += shardsAwarded;
    console.log(
      `[marathon-grant]${DRY_RUN ? " (dry-run)" : ""} ${winner.period_type} ${winner.period_key} ` +
        `#${winner.rank} ${winner.username || winner.user_id} +${days}d` +
        (shardsAwarded > 0 ? ` +${shardsAwarded} shards` : "") +
        (premiumUntil ? ` s.d. ${premiumUntil.toISOString?.() ?? premiumUntil}` : " (tanpa premium)"),
    );
    return true;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    summary.failed += 1;
    console.error(`[marathon-grant] gagal: ${error.message}`);
    return false;
  } finally {
    client.release();
  }
}

try {
  for (let i = 0; i < BATCH_LIMIT; i += 1) {
    const processed = await grantOne();
    if (!processed) break;
    if (DRY_RUN) break; // dry-run cukup satu contoh, jangan ulang terus
  }

  console.log(
    `[marathon-grant] selesai: ${summary.granted} hadiah, ${summary.days} hari premium, ` +
      `${summary.failed} gagal${DRY_RUN ? " (dry-run, tidak ada perubahan)" : ""}`,
  );

  if (summary.failed > 0) process.exitCode = 1;
} catch (error) {
  console.error("[marathon-grant] gagal:", error?.message || error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
