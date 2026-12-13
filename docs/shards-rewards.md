# Sistem Hadiah & Toko Kosmetik — Shards (`◈`)

## Ringkasan
- **Mata uang:** Shards (`◈`) — 100% sosial & kosmetik, tidak pernah mengunci atau membuka chapter.
- **Timezone:** Semua batas harian, mingguan (Senin–Minggu), dan streak check-in memakai **WIB (`Asia/Jakarta`)** lewat fungsi SQL `wib_today()`.
- **Keamanan saldo:** Semua perubahan saldo lewat fungsi Postgres atomik (`reward_award`, `reward_checkin`, `reward_buy_item`, `reward_admin_adjust`) + append-only `reward_ledger` dengan `idempotency_key`.
- **Anti-bypass:** `PATCH /api/social/me/profile` memverifikasi kepemilikan di `user_cosmetics` sebelum menyimpan frame toko (`SHOP_OWNED_BORDERS`) atau banner kustom baru (`banner:custom-upload`). Border dasar lama tetap gratis.

## File Utama
- Migrasi DB: `database/social/026_shards_rewards.sql`, `database/social/027_shards_shop_seed.sql`
- Registry kosmetik & quest: `src/lib/cosmetics.ts`, `src/lib/avatarBorders.ts`, `src/lib/rewards/quests.ts`, `src/lib/rewards/ledger.ts`
- API user: `/api/rewards/summary`, `/api/rewards/checkin`, `/api/rewards/quest/claim`, `/api/rewards/shop`, `/api/rewards/shop/buy`, `/api/rewards/inventory/equip`
- API admin: `/api/admin/rewards`
- UI user & admin: `src/app/rewards/*`, `src/components/rewards/*`, `src/components/dashboard/RewardsTab.tsx`

## Cara Operasional & Rollback
- **Matikan toko sementara:** `UPDATE reward_shop_items SET is_active = false;` (atau lewat tab Dashboard → Shards).
- **Cek integritas saldo:**
  ```sql
  select w.user_id, w.balance, coalesce(sum(l.delta), 0) as ledger_sum
  from reward_wallets w left join reward_ledger l on l.user_id = w.user_id
  group by w.user_id, w.balance
  having w.balance <> coalesce(sum(l.delta), 0);
  ```
- **Rollback total:** drop tabel `user_cosmetics`, `reward_purchases`, `reward_shop_items`, `reward_quest_claims`, `reward_daily`, `reward_ledger`, `reward_wallets` serta fungsi `reward_*` & `wib_today()`. Kolom lama `avatar_border` dan `banner_url` tetap utuh.
