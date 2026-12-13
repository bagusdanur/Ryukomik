-- Seed katalog awal Toko Shards Ryukomik (28 item)
-- Border dasar lama (violet, cyan, ember, sakura, api, es, galaksi, emas) TETAP GRATIS.
-- Toko menjual 8 frame WebP shop-* yang sudah ada di public/borders/ + 3 frame SVG baru + kosmetik sosial.

insert into reward_shop_items (slug, kind, label, description, price, rarity, payload, min_level, premium_only, is_active, sort_order)
values
  -- A. Frame Avatar (8 WebP existing + 3 SVG baru)
  ('border:shop-105', 'border', 'Blue Effect', 'Frame aura biru elektrik di sekeliling avatar.', 350, 'uncommon', '{"borderId":"shop-105"}', 0, false, true, 10),
  ('border:shop-108', 'border', 'Black Flower', 'Ornamen kelopak hitam elegan.', 600, 'rare', '{"borderId":"shop-108"}', 0, false, true, 12),
  ('border:shop-109', 'border', 'Silver Moon', 'Bingkai bulan perak dingin.', 650, 'rare', '{"borderId":"shop-109"}', 0, false, true, 14),
  ('border:ryu-scale', 'border', 'Sisik Naga', 'Frame orisinal motif sisik naga Ryukomik.', 700, 'rare', '{"borderId":"ryu-scale"}', 0, false, true, 15),
  ('border:shop-111', 'border', 'Shark Fang', 'Frame taring hiu tajam untuk profil.', 750, 'rare', '{"borderId":"shop-111"}', 0, false, true, 16),
  ('border:shop-112', 'border', 'Black Eye', 'Bingkai aura gelap dengan aksen ungu.', 1000, 'epic', '{"borderId":"shop-112"}', 5, false, true, 18),
  ('border:shop-115', 'border', 'White Flowers', 'Rangkaian bunga putih bersih bercahaya.', 1100, 'epic', '{"borderId":"shop-115"}', 5, false, true, 20),
  ('border:ryu-jade', 'border', 'Aura Zamrud', 'Frame kristal zamrud bersegi orisinal Ryukomik.', 1200, 'epic', '{"borderId":"ryu-jade"}', 8, false, true, 22),
  ('border:shop-117', 'border', 'White Skull', 'Frame tengkorak putih prestige.', 1500, 'prestige', '{"borderId":"shop-117"}', 10, false, true, 24),
  ('border:shop-118', 'border', 'Noir Splatter Aura', 'Aura tinta gelap eksklusif tingkat tinggi.', 1800, 'prestige', '{"borderId":"shop-118"}', 10, false, true, 26),
  ('border:ryu-crown', 'border', 'Mahkota Ryu', 'Bingkai mahkota naga emas prestige Ryukomik.', 2000, 'prestige', '{"borderId":"ryu-crown"}', 15, false, true, 28),

  -- B. Warna Nama (tampil di komentar, komunitas, dan profil)
  ('name:rose', 'name_color', 'Nama Mawar', 'Warna nama merah muda lembut.', 250, 'uncommon', '{"colorId":"rose"}', 0, false, true, 40),
  ('name:cyan', 'name_color', 'Nama Sian', 'Warna nama biru sian terang.', 250, 'uncommon', '{"colorId":"cyan"}', 0, false, true, 42),
  ('name:emerald', 'name_color', 'Nama Zamrud', 'Warna nama hijau zamrud bersih.', 250, 'uncommon', '{"colorId":"emerald"}', 0, false, true, 44),
  ('name:violet', 'name_color', 'Nama Violet', 'Warna nama ungu khas Ryukomik.', 400, 'rare', '{"colorId":"violet"}', 0, false, true, 46),
  ('name:crimson', 'name_color', 'Nama Crimson', 'Warna nama merah tua tegas.', 450, 'rare', '{"colorId":"crimson"}', 0, false, true, 48),
  ('name:gold', 'name_color', 'Nama Emas', 'Warna nama emas prestige.', 800, 'prestige', '{"colorId":"gold"}', 5, false, true, 50),

  -- C. Gelembung Komentar (tampil di komentar chapter & timeline)
  ('bubble:violet', 'comment_bubble', 'Gelembung Violet', 'Latar komentar bernuansa ungu tipis.', 300, 'uncommon', '{"bubbleId":"violet"}', 0, false, true, 60),
  ('bubble:cyan', 'comment_bubble', 'Gelembung Sian', 'Latar komentar bernuansa sian dingin.', 300, 'uncommon', '{"bubbleId":"cyan"}', 0, false, true, 62),
  ('bubble:emerald', 'comment_bubble', 'Gelembung Zamrud', 'Latar komentar bernuansa hijau zamrud.', 450, 'rare', '{"bubbleId":"emerald"}', 0, false, true, 64),
  ('bubble:crimson', 'comment_bubble', 'Gelembung Crimson', 'Latar komentar bernuansa merah crimson.', 500, 'rare', '{"bubbleId":"crimson"}', 0, false, true, 66),
  ('bubble:gold', 'comment_bubble', 'Gelembung Emas', 'Latar komentar emas eksklusif.', 900, 'prestige', '{"bubbleId":"gold"}', 5, false, true, 68),

  -- D. Banner Profil (preset pola ringan + lisensi custom upload)
  ('banner:midnight-grid', 'banner', 'Banner Langit Malam', 'Header profil motif garis malam gelap.', 300, 'uncommon', '{"bannerId":"midnight-grid"}', 0, false, true, 80),
  ('banner:ocean-wave', 'banner', 'Banner Samudra Dalam', 'Header profil motif ombak biru gelap.', 300, 'uncommon', '{"bannerId":"ocean-wave"}', 0, false, true, 82),
  ('banner:crimson-peak', 'banner', 'Banner Puncak Crimson', 'Header profil motif puncak merah gelap.', 500, 'rare', '{"bannerId":"crimson-peak"}', 0, false, true, 84),
  ('banner:jade-mist', 'banner', 'Banner Kabut Zamrud', 'Header profil motif zamrud tenang.', 500, 'rare', '{"bannerId":"jade-mist"}', 0, false, true, 86),
  ('banner:custom-upload', 'banner', 'Lisensi Banner Kustom', 'Buka akses pasang URL gambar banner profil sendiri.', 800, 'epic', '{"bannerId":"custom-upload"}', 0, false, true, 88),

  -- E. Gelar Profil (Title)
  ('title:night-owl', 'title', 'Penjaga Malam', 'Gelar khusus pembaca begadang.', 250, 'uncommon', '{"titleId":"night-owl"}', 0, false, true, 100),
  ('title:murim-wanderer', 'title', 'Pendekar Murim', 'Gelar untuk penggemar dunia persilatan.', 500, 'rare', '{"titleId":"murim-wanderer"}', 0, false, true, 102),
  ('title:raw-hunter', 'title', 'Pemburu Raw', 'Gelar untuk yang selalu terdepan baca rilis baru.', 500, 'rare', '{"titleId":"raw-hunter"}', 0, false, true, 104),
  ('title:sky-dragon', 'title', 'Naga Langit', 'Gelar tertinggi koleksi Ryukomik.', 1200, 'prestige', '{"titleId":"sky-dragon"}', 10, false, true, 106)
on conflict (slug) do update
  set kind = excluded.kind,
      label = excluded.label,
      description = excluded.description,
      price = excluded.price,
      rarity = excluded.rarity,
      payload = excluded.payload,
      min_level = excluded.min_level,
      premium_only = excluded.premium_only,
      sort_order = excluded.sort_order,
      updated_at = now();
