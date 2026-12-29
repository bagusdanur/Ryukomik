import { bearerToken } from "@/lib/social/auth";
import { decodeSocialCursor, encodeSocialCursor } from "@/lib/social/cursor";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { getVerifiedUserId } from "@/lib/serverRoleCache";
import { evaluateBan } from "@/lib/banPolicy";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!UUID.test(id)) {
      return socialJson({ error: "Koleksi tidak ditemukan." }, { status: 404 });
    }

    const token = bearerToken(request);
    const viewerId = token ? await getVerifiedUserId(token).catch(() => null) : null;
    const cursor = decodeSocialCursor(new URL(request.url).searchParams.get("cursor"));

    // 1. Cek di social_collections dulu
    const socialRes = await socialQuery<Record<string, any>>(
      `select c.id::text as id, c.user_id, c.name, c.description,
              coalesce(
                c.cover_url,
                (select i.image from social_collection_items i
                  where i.collection_id = c.id and i.image is not null and i.image <> ''
                  order by i.position desc, i.created_at desc limit 1)
              ) as cover_url,
              (select i.source from social_collection_items i
                where i.collection_id = c.id and i.image is not null and i.image <> ''
                order by i.position desc, i.created_at desc limit 1) as cover_source,
              c.visibility,
              greatest(
                coalesce(c.items_count, 0),
                (select count(*)::int from social_collection_items i where i.collection_id = c.id)
              ) as items_count,
              c.updated_at,
              p.is_banned, p.banned_until,
              json_build_object('username', p.username, 'avatar_url', p.avatar_url, 'avatar_border', p.avatar_border) as profiles
         from social_collections c
         join social_profiles p on p.user_id = c.user_id
        where c.id = $1
          and (c.visibility <> 'private' or ($2::uuid is not null and c.user_id = $2::uuid))`,
      [id, viewerId],
    );

    if (socialRes.rows[0]) {
      const row = socialRes.rows[0];
      if (evaluateBan({ is_banned: row.is_banned, banned_until: row.banned_until }).banned) {
        return socialJson({ error: "Koleksi tidak tersedia." }, { status: 404 });
      }
      const { is_banned: _b, banned_until: _u, ...collection } = row;
      const r = await socialQuery(
        `select collection_id, coalesce(source, 'komiku') as source, slug,
                coalesce(title, slug) as title, image, position, created_at
           from social_collection_items
          where collection_id = $1
            and ($2::timestamptz is null or (created_at, slug) < ($2::timestamptz, $3))
          order by created_at desc, slug desc
          limit 21`,
        [id, cursor?.createdAt || null, cursor?.id || null],
      );
      const items = r.rows.slice(0, 20);
      return socialJson({
        collection,
        items,
        nextCursor:
          r.rows.length > 20
            ? encodeSocialCursor(items.at(-1)?.created_at as string, items.at(-1)?.slug as string)
            : null,
      });
    }

    // 2. Fallback ke user_collections (dibuat dari halaman Koleksi /files)
    const userRes = await socialQuery<Record<string, any>>(
      `select c.id::text as id, c.user_id, c.name, c.description,
              coalesce(
                c.cover_url,
                (select i.image from user_collection_items i
                  where i.collection_id = c.id and i.image is not null and i.image <> ''
                  order by i.created_at desc limit 1)
              ) as cover_url,
              (select i.source from user_collection_items i
                where i.collection_id = c.id and i.image is not null and i.image <> ''
                order by i.created_at desc limit 1) as cover_source,
              case when c.is_public then 'public' else 'private' end as visibility,
              (select count(*)::int from user_collection_items i where i.collection_id = c.id) as items_count,
              c.updated_at,
              p.is_banned, p.banned_until,
              json_build_object('username', p.username, 'avatar_url', p.avatar_url, 'avatar_border', p.avatar_border) as profiles
         from user_collections c
         join social_profiles p on p.user_id = c.user_id
        where c.id = $1
          and (c.is_public = true or ($2::uuid is not null and c.user_id = $2::uuid))`,
      [id, viewerId],
    );

    if (!userRes.rows[0]) {
      return socialJson({ error: "Koleksi tidak ditemukan." }, { status: 404 });
    }

    const row = userRes.rows[0];
    if (evaluateBan({ is_banned: row.is_banned, banned_until: row.banned_until }).banned) {
      return socialJson({ error: "Koleksi tidak tersedia." }, { status: 404 });
    }
    const { is_banned: _b, banned_until: _u, ...collection } = row;

    const r = await socialQuery(
      `select collection_id, coalesce(source, 'komiku') as source, slug,
              coalesce(title, slug) as title, image, position, created_at
         from user_collection_items
        where collection_id = $1
          and ($2::timestamptz is null or (created_at, slug) < ($2::timestamptz, $3))
        order by created_at desc, slug desc
        limit 21`,
      [id, cursor?.createdAt || null, cursor?.id || null],
    );
    const items = r.rows.slice(0, 20);
    return socialJson({
      collection,
      items,
      nextCursor:
        r.rows.length > 20
          ? encodeSocialCursor(items.at(-1)?.created_at as string, items.at(-1)?.slug as string)
          : null,
    });
  } catch (e) {
    return socialError(e);
  }
}
