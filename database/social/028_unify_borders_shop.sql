-- Satukan seluruh border non-premium ke dalam sistem Toko Shards.
-- Border `default` tetap gratis.
-- Border `premiumOnly` (shop-107, shop-110, shop-113, shop-114, shop-116) tetap eksklusif VIP/Premium.
-- Border `rankOnly` (marathon-1, marathon-2, marathon-3) tetap eksklusif Juara Marathon.

insert into reward_shop_items (slug, kind, label, description, price, rarity, payload, min_level, premium_only, is_active, sort_order)
values
  -- Ring Warna (entry-tier Shards: 3–5 hari aktivitas normal)
  ('border:cyan', 'border', 'Ring Sian', 'Ring avatar warna biru sian cerah.', 150, 'uncommon', '{"borderId":"cyan"}', 0, false, true, 1),
  ('border:violet', 'border', 'Ring Violet', 'Ring avatar warna ungu khas Ryukomik.', 150, 'uncommon', '{"borderId":"violet"}', 0, false, true, 2),
  ('border:ember', 'border', 'Ring Ember', 'Ring avatar warna jingga bara api.', 150, 'uncommon', '{"borderId":"ember"}', 0, false, true, 3),
  ('border:event', 'border', 'Ring Sakura Pink', 'Ring avatar warna merah muda cerah.', 200, 'uncommon', '{"borderId":"event"}', 0, false, true, 4),
  ('border:gold', 'border', 'Ring Emas', 'Ring avatar warna emas klasik.', 250, 'uncommon', '{"borderId":"gold"}', 0, false, true, 5),

  -- Frame Klasik SVG (mid-tier Shards: 6–10 hari aktivitas normal)
  ('border:sakura', 'border', 'Frame Sakura', 'Frame avatar orisinal kelopak sakura.', 300, 'uncommon', '{"borderId":"sakura"}', 0, false, true, 6),
  ('border:es', 'border', 'Frame Es', 'Frame avatar kristal es dingin.', 300, 'uncommon', '{"borderId":"es"}', 0, false, true, 7),
  ('border:api', 'border', 'Frame Api', 'Frame avatar kobaran api klasik.', 350, 'uncommon', '{"borderId":"api"}', 0, false, true, 8),
  ('border:galaksi', 'border', 'Frame Galaksi', 'Frame avatar bintang galaksi ungu.', 450, 'rare', '{"borderId":"galaksi"}', 0, false, true, 9),
  ('border:emas', 'border', 'Frame Emas Klasik', 'Frame avatar ornamen emas elegan.', 500, 'rare', '{"borderId":"emas"}', 0, false, true, 10)
on conflict (slug) do update
  set kind = excluded.kind,
      label = excluded.label,
      description = excluded.description,
      price = excluded.price,
      rarity = excluded.rarity,
      payload = excluded.payload,
      min_level = excluded.min_level,
      premium_only = excluded.premium_only,
      is_active = excluded.is_active,
      sort_order = excluded.sort_order,
      updated_at = now();

-- Geser sort_order border shop-105 ke 11 agar urutan katalog rapi (Ring -> Klasik -> Premium/Prestige Shop)
update reward_shop_items
   set sort_order = 11, updated_at = now()
 where slug = 'border:shop-105' and sort_order = 10;

-- Grandfather: member yang SEBELUM migrasi ini sudah memakai salah satu border lama
-- otomatis mendapatkannya di user_cosmetics agar tidak kehilangan border yang sedang dipakai.
insert into user_cosmetics (user_id, kind, item_slug, equipped)
select sp.user_id, 'border', 'border:' || sp.avatar_border, false
  from social_profiles sp
 where sp.avatar_border in ('gold', 'violet', 'cyan', 'ember', 'event', 'sakura', 'api', 'es', 'galaksi', 'emas')
on conflict (user_id, kind, item_slug) do nothing;

-- Sinkronkan status equipped=true bagi user yang sedang memakai border lama tersebut
-- dan belum memiliki border lain yang berstatus equipped=true.
update user_cosmetics uc
   set equipped = true
  from social_profiles sp
 where uc.user_id = sp.user_id
   and uc.kind = 'border'
   and sp.avatar_border in ('gold', 'violet', 'cyan', 'ember', 'event', 'sakura', 'api', 'es', 'galaksi', 'emas')
   and uc.item_slug = 'border:' || sp.avatar_border
   and not exists (
     select 1
       from user_cosmetics existing
      where existing.user_id = uc.user_id
        and existing.kind = 'border'
        and existing.equipped = true
   );
