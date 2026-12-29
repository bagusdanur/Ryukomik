import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { evaluateBan } from "@/lib/banPolicy";

// Koleksi publik milik user tertentu, untuk section Koleksi di halaman profil.
// Menggabungkan koleksi baca (user_collections, dibuat dari menu Koleksi /files)
// dan koleksi sosial lama (social_collections) agar semua koleksi publik tampil.
export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const profile = await socialQuery<{
      user_id: string;
      is_banned: boolean | null;
      banned_until: string | null;
    }>(
      "select user_id, is_banned, banned_until from social_profiles where lower(username) = lower($1)",
      [decodeURIComponent(username)],
    );
    if (!profile.rows[0]) {
      return socialJson({ error: "Profil tidak ditemukan." }, { status: 404 });
    }
    if (evaluateBan(profile.rows[0]).banned) {
      return socialJson(
        { items: [], suspended: true },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
      );
    }

    const userId = profile.rows[0].user_id;
    const r = await socialQuery(
      `select * from (
         select c.id::text as id,
                c.name,
                c.description,
                coalesce(
                  c.cover_url,
                  (select i.image from user_collection_items i
                    where i.collection_id = c.id and i.image is not null and i.image <> ''
                    order by i.created_at desc limit 1)
                ) as cover_url,
                (select i.source from user_collection_items i
                  where i.collection_id = c.id and i.image is not null and i.image <> ''
                  order by i.created_at desc limit 1) as cover_source,
                (select count(*)::int from user_collection_items i where i.collection_id = c.id) as items_count,
                c.updated_at
           from user_collections c
          where c.user_id = $1
            and c.is_public = true
         union all
         select c.id::text as id,
                c.name,
                c.description,
                coalesce(
                  c.cover_url,
                  (select i.image from social_collection_items i
                    where i.collection_id = c.id and i.image is not null and i.image <> ''
                    order by i.position desc, i.created_at desc limit 1)
                ) as cover_url,
                (select i.source from social_collection_items i
                  where i.collection_id = c.id and i.image is not null and i.image <> ''
                  order by i.position desc, i.created_at desc limit 1) as cover_source,
                greatest(
                  coalesce(c.items_count, 0),
                  (select count(*)::int from social_collection_items i where i.collection_id = c.id)
                ) as items_count,
                c.updated_at
           from social_collections c
          where c.user_id = $1
            and c.visibility = 'public'
       ) combined
       order by updated_at desc
       limit 24`,
      [userId],
    );
    return socialJson(
      { items: r.rows },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } },
    );
  } catch (error) {
    return socialError(error);
  }
}
