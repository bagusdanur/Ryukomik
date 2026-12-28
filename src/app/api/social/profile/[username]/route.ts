import { bearerToken } from "@/lib/social/auth";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { getVerifiedUserId } from "@/lib/serverRoleCache";

export async function GET(request:Request,context:{params:Promise<{username:string}>}){try{const {username}=await context.params;const result=await socialQuery(`select p.user_id as id,p.username,p.avatar_url,p.avatar_border,p.banner_url,p.banner_preset,p.name_color,p.comment_bubble,p.profile_title,coalesce(p.equipped_emblems,'{}'::text[]) as equipped_emblems,(select count(*)::int from user_achievements ua where ua.user_id=p.user_id) as achievements_unlocked,p.bio,p.level,p.xp,p.role,p.is_premium,p.premium_until,
    greatest(coalesce(p.total_reads,0),(select count(*)::int from user_reads ur where ur.user_id=p.user_id)) as total_reads,
    (select count(*)::int from comments cm where cm.user_id=p.user_id and cm.deleted_at is null) as total_comments,
    p.created_at,p.show_public_reads,p.show_public_comments,p.show_public_join_date,
    (select count(*)::int from social_follows f where f.following_id=p.user_id) followers,
    (select count(*)::int from social_follows f where f.follower_id=p.user_id) following,
    (select count(*)::int from social_collections c where c.user_id=p.user_id and c.visibility='public') collections,
    exists (select 1 from scanlator_profiles s where s.user_id=p.user_id and s.status <> 'revoked') is_scanlator
    from social_profiles p where lower(p.username)=lower($1) limit 1`,[decodeURIComponent(username)]);const row=result.rows[0] as Record<string, any>;if(!row)return socialJson({error:"Profil tidak ditemukan."},{status:404});
  // Total baca & komentar selalu ditampilkan di profil publik; tanggal bergabung mengikuti preferensi privasi.
  const profile: Record<string, any> = {...row,
    total_reads: Number(row.total_reads ?? 0),
    total_comments: Number(row.total_comments ?? 0),
    created_at: row.show_public_join_date === false ? null : row.created_at,
  };let viewerFollowing=false;const token=bearerToken(request);if(token){const viewerId=await getVerifiedUserId(token).catch(()=>null);if(viewerId){const followed=await socialQuery("select 1 from social_follows where follower_id=$1 and following_id=$2",[viewerId,profile.id]);viewerFollowing=Boolean(followed.rowCount);}}return socialJson({profile,viewerFollowing},{headers:{"Cache-Control":token?"private, no-store":"public, s-maxage=300, stale-while-revalidate=300"}});}catch(error){return socialError(error);}}
