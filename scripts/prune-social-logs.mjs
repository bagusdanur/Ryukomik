#!/usr/bin/env node
/**
 * Rotasi aman tabel log besar di ryukomik_social agar ukuran DB & backup harian tetap ringan:
 *  - profile_write_log : hapus log audit > 30 hari
 *  - marathon_reads    : hapus log mentah mingguan > 35 hari & bulanan > 65 hari
 *                        (skor & pemenang periode lama sudah permanen di marathon_scores/marathon_winners)
 *
 * Penghapusan dilakukan per batch 10.000 baris agar tidak mengunci tabel atau bikin spike CPU.
 *
 *   node --env-file=.env.local scripts/prune-social-logs.mjs --dry-run
 *   node --env-file=.env.local scripts/prune-social-logs.mjs
 */
import pg from "pg";

const DRY_RUN = process.argv.includes("--dry-run");
const BATCH_SIZE = 10000;
const connectionString = process.env.SOCIAL_DATABASE_URL;

if (!connectionString) {
  console.error("[prune-social-logs] SOCIAL_DATABASE_URL tidak di-set");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString, application_name: "prune-social-logs" });

async function pruneBatched(label, countSql, deleteSql) {
  const { rows } = await pool.query(countSql);
  const eligible = Number(rows[0]?.c || 0);
  if (DRY_RUN) {
    console.log(`[prune-social-logs] (dry-run) ${label}: ${eligible} baris memenuhi syarat`);
    return 0;
  }
  if (!eligible) {
    console.log(`[prune-social-logs] ${label}: 0 baris perlu dibersihkan`);
    return 0;
  }

  let totalDeleted = 0;
  while (true) {
    const res = await pool.query(deleteSql, [BATCH_SIZE]);
    const deleted = res.rowCount || 0;
    totalDeleted += deleted;
    if (deleted < BATCH_SIZE) break;
  }
  console.log(`[prune-social-logs] ${label}: ${totalDeleted} baris dihapus`);
  return totalDeleted;
}

try {
  const pwl = await pruneBatched(
    "profile_write_log (>30h)",
    "select count(*)::int as c from profile_write_log where created_at < now() - interval '30 days'",
    `delete from profile_write_log
      where id in (
        select id from profile_write_log
         where created_at < now() - interval '30 days'
         limit $1
      )`,
  );

  const mrWeekly = await pruneBatched(
    "marathon_reads weekly (>35h)",
    "select count(*)::int as c from marathon_reads where period_type = 'weekly' and read_at < now() - interval '35 days'",
    `delete from marathon_reads
      where id in (
        select id from marathon_reads
         where period_type = 'weekly' and read_at < now() - interval '35 days'
         limit $1
      )`,
  );

  const mrMonthly = await pruneBatched(
    "marathon_reads monthly (>65h)",
    "select count(*)::int as c from marathon_reads where period_type = 'monthly' and read_at < now() - interval '65 days'",
    `delete from marathon_reads
      where id in (
        select id from marathon_reads
         where period_type = 'monthly' and read_at < now() - interval '65 days'
         limit $1
      )`,
  );

  console.log(
    `[prune-social-logs] selesai${DRY_RUN ? " (dry-run)" : ""}: total=${pwl + mrWeekly + mrMonthly}`,
  );
} finally {
  await pool.end();
}
