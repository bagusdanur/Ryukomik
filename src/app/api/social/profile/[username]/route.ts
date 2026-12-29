import { bearerToken } from "@/lib/social/auth";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { getCachedRole, getVerifiedUserId } from "@/lib/serverRoleCache";
import { evaluateBan } from "@/lib/banPolicy";

export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const result = await socialQuery(
      `select p.user_id as id, p.username, p.avatar_url, p.avatar_border, p.banner_url, p.banner_preset,
              p.name_color, p.comment_bubble, p.profile_title,
              coalesce(p.equipped_emblems, '{}'::text[]) as equipped_emblems,
              (select count(*)::int from user_achievements ua where ua.user_id = p.user_id) as achievements_unlocked,
              p.bio, p.level, p.xp, p.role, p.is_premium, p.premium_until,
              p.is_banned, p.banned_until, p.ban_reason, p.banned_at,
              greatest(coalesce(p.total_reads, 0), (select count(*)::int from user_reads ur where ur.user_id = p.user_id)) as total_reads,
              (select count(*)::int from comments cm where cm.user_id = p.user_id and cm.deleted_at is null) as total_comments,
              p.created_at, p.show_public_reads, p.show_public_comments, p.show_public_join_date,
              (select count(*)::int from social_follows f where f.following_id = p.user_id) as followers,
              (select count(*)::int from social_follows f where f.follower_id = p.user_id) as following,
              (
                (select count(*)::int from social_collections c where c.user_id = p.user_id and c.visibility = 'public') +
                (select count(*)::int from user_collections uc where uc.user_id = p.user_id and uc.is_public = true)
              ) as collections,
              exists (select 1 from scanlator_profiles s where s.user_id = p.user_id and s.status <> 'revoked') as is_scanlator
         from social_profiles p
        where lower(p.username) = lower($1)
        limit 1`,
      [decodeURIComponent(username)],
    );
    const row = result.rows[0] as Record<string, any> | undefined;
    if (!row) return socialJson({ error: "Profil tidak ditemukan." }, { status: 404 });

    const token = bearerToken(request);
    const viewerId = token ? await getVerifiedUserId(token).catch(() => null) : null;
    const ban = evaluateBan({
      is_banned: Boolean(row.is_banned),
      banned_until: row.banned_until ?? null,
    });

    if (ban.banned) {
      const viewerRole = viewerId ? await getCachedRole(viewerId).catch(() => null) : null;
      const viewerIsStaff = Boolean(viewerRole?.isAdmin || viewerRole?.isStaff);

      return socialJson(
        {
          suspended: true,
          viewerFollowing: false,
          viewerIsStaff,
          profile: {
            id: row.id,
            username: row.username,
            is_banned: true,
            is_suspended: true,
            permanent_ban: ban.permanent,
            banned_until: ban.expiresAt,
            banned_at: viewerIsStaff ? row.banned_at ?? null : null,
            ban_reason: viewerIsStaff ? row.ban_reason ?? null : null,
            followers: 0,
            following: 0,
            collections: 0,
          },
        },
        {
          headers: token
            ? { "Cache-Control": "private, no-store", Vary: "Authorization" }
            : { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" },
        },
      );
    }

    // Total baca & komentar selalu ditampilkan di profil publik; tanggal bergabung mengikuti preferensi privasi.
    const {
      is_banned: _ignoredBanned,
      banned_until: _ignoredUntil,
      ban_reason: _ignoredReason,
      banned_at: _ignoredBannedAt,
      ...publicRow
    } = row;
    const profile: Record<string, any> = {
      ...publicRow,
      is_suspended: false,
      total_reads: Number(row.total_reads ?? 0),
      total_comments: Number(row.total_comments ?? 0),
      created_at: row.show_public_join_date === false ? null : row.created_at,
    };

    let viewerFollowing = false;
    if (viewerId) {
      const followed = await socialQuery(
        "select 1 from social_follows where follower_id = $1 and following_id = $2",
        [viewerId, profile.id],
      );
      viewerFollowing = Boolean(followed.rowCount);
    }

    return socialJson(
      { suspended: false, profile, viewerFollowing },
      {
        headers: token
          ? { "Cache-Control": "private, no-store", Vary: "Authorization" }
          : { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300" },
      },
    );
  } catch (error) {
    return socialError(error);
  }
}
