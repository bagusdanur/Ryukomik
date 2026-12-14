import { revalidateTag } from "next/cache";
import { ADULT_ENABLED } from "@/config/siteMode";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { decodeSocialCursor, encodeSocialCursor } from "@/lib/social/cursor";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { allowsSocialNotification } from "@/lib/social/notifications";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { awardActivityShards, bumpDailyCounter } from "@/lib/rewards/ledger";

function validMedia(value: unknown) {
  if (value === null || value === "" || value === undefined) return null;
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("https://")) throw new Error("INVALID_MEDIA");
  const url = new URL(value); if (["localhost","127.0.0.1","0.0.0.0","::1"].includes(url.hostname)) throw new Error("INVALID_MEDIA");
  return value;
}

export async function GET(request: Request) {
  try {
    const url=new URL(request.url), scope=url.searchParams.get("scope")||"following", profileId=url.searchParams.get("userId"), parentId=url.searchParams.get("parentId"), cursor=decodeSocialCursor(url.searchParams.get("cursor"));
    // Konteks: "anime" + slug episode -> komentar per-episode. Null = timeline biasa.
    const contextType=url.searchParams.get("contextType")==="anime"?"anime":null;
    const contextId=contextType?url.searchParams.get("contextId")||null:null;
    if(contextType&&!contextId)return socialJson({error:"Konteks tidak lengkap."},{status:400});
    // Komentar anime boleh dibaca tanpa login (pengunjung streaming kebanyakan
    // anonim). Viewer anonim pakai UUID nol: semua cek "milik saya"/like/follow
    // otomatis false, tanpa perlu menyentuh Supabase.
    let viewerId:string;
    if(contextType){viewerId=await requireUserId(request).catch(()=>"00000000-0000-0000-0000-000000000000");}
    else{viewerId=await requireUserId(request);await ensureSocialProfile(viewerId);}
    const asc=Boolean(parentId), direction=asc?">":"<", order=asc?"asc":"desc";
    const result=await socialQuery(`select p.id,p.author_id,p.parent_id,p.reply_to_id,(select rp.username from social_posts rp2 join social_profiles rp on rp.user_id=rp2.author_id where rp2.id=p.reply_to_id) as reply_to_name,p.content,p.image_url,p.is_sensitive,p.visibility,p.likes_count,p.replies_count,p.created_at,p.updated_at,p.edited_at,p.context_type,p.context_id,
      json_build_object('username',sp.username,'avatar_url',sp.avatar_url,'avatar_border',sp.avatar_border,'name_color',sp.name_color,'comment_bubble',sp.comment_bubble,'profile_title',sp.profile_title,'level',sp.level,'role',sp.role,'is_premium',sp.is_premium,'total_reads',sp.total_reads,'is_scanlator',exists(select 1 from scanlator_profiles sc where sc.user_id=sp.user_id and sc.status <> 'revoked')) profiles,
      exists(select 1 from social_post_likes l where l.post_id=p.id and l.user_id=$1) viewer_liked,
      exists(select 1 from social_post_bookmarks k where k.post_id=p.id and k.user_id=$1) viewer_bookmarked,(p.author_id=$1) viewer_owns
      from social_posts p join social_profiles sp on sp.user_id=p.author_id
      where (($2::uuid is null and p.parent_id is null) or ($2::uuid is not null and p.parent_id=$2))
      and ($3<>'profile' or p.author_id=$4::uuid)
      and ($2::uuid is not null or $3<>'following' or p.author_id=$1 or exists(select 1 from social_follows f where f.follower_id=$1 and f.following_id=p.author_id))
      and ($3 not in ('public','explore') or p.visibility='public')
      and (p.visibility='public' or p.author_id=$1 or exists(select 1 from social_follows f where f.follower_id=$1 and f.following_id=p.author_id))
      and (($7::text is null and p.context_type is null) or (p.context_type=$7 and p.context_id=$8))
      and (p.is_sensitive = false or $9::boolean)
      and not exists(select 1 from social_mutes m where m.user_id=$1 and m.muted_id=p.author_id)
      and not exists(select 1 from social_blocks b where (b.blocker_id=$1 and b.blocked_id=p.author_id) or (b.blocker_id=p.author_id and b.blocked_id=$1))
      and ($5::timestamptz is null or (p.created_at,p.id) ${direction} ($5::timestamptz,$6::uuid)) order by p.created_at ${order},p.id ${order} limit 21`,
      [viewerId,parentId||null,scope,profileId||null,cursor?.createdAt||null,cursor?.id||null,contextType,contextId,ADULT_ENABLED]);
    const items=result.rows.slice(0,20);
    return socialJson({items,nextCursor:result.rows.length>20?encodeSocialCursor(items.at(-1)?.created_at as string,items.at(-1)?.id as string):null},{headers:{"Cache-Control":"private, no-store, max-age=0",Vary:"Authorization"}});
  } catch(error){return socialError(error);}
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request); const userId=await requireUserId(request); await ensureSocialProfile(userId);
    if(!socialLimit(request,userId,12)) return socialJson({error:"Terlalu banyak posting."},{status:429});
    const body=await request.json() as {content?:string;image_url?:string;visibility?:string;parent_id?:string;reply_to_id?:string;contextType?:string;contextId?:string;is_sensitive?:boolean};
    // Komentar anime: context_type='anime' + slug episode. Tidak masuk aktivitas
    // sosial (biar timeline tidak banjir komentar anime) dan selalu publik.
    const contextType=body.contextType==="anime"?"anime":null;
    const contextId=contextType?String(body.contextId||"").trim().slice(0,200)||null:null;
    if(contextType&&!contextId)return socialJson({error:"Konteks tidak lengkap."},{status:400});
    const media=validMedia(body.image_url), content=body.content?.trim().slice(0,500)||(media?"[sticker]":"");
    // Penanda 18+ hanya bermakna kalau ada gambar; post teks tidak bisa ditandai.
    const sensitive = media && ADULT_ENABLED ? body.is_sensitive === true : false;
    if(!content)return socialJson({error:"Posting tidak boleh kosong."},{status:400});
    const visibility=contextType?"public":body.visibility==="followers"?"followers":"public";
    let parent:{id:string;author_id:string;context_id?:string|null;username?:string}|undefined, replyTarget:{id:string;author_id:string;parent_id:string|null;username?:string}|undefined;
    if(body.parent_id){const found=await socialQuery<{id:string;author_id:string;context_id:string|null;username:string}>("select p.id,p.author_id,p.context_id,sp.username from social_posts p join social_profiles sp on sp.user_id=p.author_id where p.id=$1 and p.parent_id is null",[body.parent_id]);parent=found.rows[0];if(!parent)return socialJson({error:"Posting induk tidak ditemukan."},{status:404});await ensureSocialProfile(parent.author_id);}
    if(body.reply_to_id&&parent){const found=await socialQuery<{id:string;author_id:string;parent_id:string|null;username:string}>("select p.id,p.author_id,p.parent_id,sp.username from social_posts p join social_profiles sp on sp.user_id=p.author_id where p.id=$1",[body.reply_to_id]);replyTarget=found.rows[0];if(!replyTarget||(replyTarget.id!==parent.id&&replyTarget.parent_id!==parent.id))return socialJson({error:"Balasan yang dituju tidak ditemukan."},{status:404});await ensureSocialProfile(replyTarget.author_id);}
    const notificationTarget=replyTarget||parent;
    const notify=notificationTarget&&notificationTarget.author_id!==userId?await allowsSocialNotification(notificationTarget.author_id,"replies"):false;
    const post=await socialTransaction(async client=>{const actor=await client.query<{username:string;avatar_url:string|null;avatar_border:string|null;name_color:string|null;comment_bubble:string|null;profile_title:string|null;level:number;role:string|null;is_premium:boolean}>("select username,avatar_url,avatar_border,name_color,comment_bubble,profile_title,level,role,is_premium from social_profiles where user_id=$1",[userId]);const profile=actor.rows[0]||{username:"User",avatar_url:null,avatar_border:null,name_color:null,comment_bubble:null,profile_title:null,level:1,role:null,is_premium:false};const name=profile.username;const inserted=await client.query<{id:string;author_id:string;parent_id:string|null;reply_to_id:string|null;content:string;image_url:string|null;visibility:string;likes_count:number;replies_count:number;created_at:string}>("insert into social_posts(author_id,parent_id,reply_to_id,content,image_url,visibility,context_type,context_id,is_sensitive) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id,author_id,parent_id,reply_to_id,content,image_url,is_sensitive,visibility,likes_count,replies_count,created_at",[userId,parent?.id||null,replyTarget?.id||parent?.id||null,content,media,visibility,contextType,contextId,sensitive]);if(notificationTarget&&notify)await client.query("insert into social_notifications(user_id,actor_id,actor_name,type,slug,target_id) values($1,$2,$3,'social_reply',$5,$4)",[notificationTarget.author_id,userId,name,parent?.id||notificationTarget.id,parent?.context_id?`anime:${parent.context_id}:${inserted.rows[0].id}`:inserted.rows[0].id]);if(!contextType)await client.query("insert into social_activity_events(actor_id,actor_name,event_type,entity_id,entity_label,visibility) values($1,$2,$3,$4,$5,$6)",[userId,name,parent?"replied_post":"created_post",inserted.rows[0].id,content.slice(0,80),visibility]);return {...inserted.rows[0],reply_to_name:replyTarget?.username||parent?.username||null,profiles:profile};});
    let shardReward = { awarded: 0, balance: 0 };
    if (!contextType && !parent && content.length >= 5) {
      void bumpDailyCounter(userId, "posts", 1);
      shardReward = await awardActivityShards(userId, "post", post.id);
    } else if (content.length >= 10 && (parent || contextType === "anime")) {
      void bumpDailyCounter(userId, "comments", 1);
      shardReward = await awardActivityShards(userId, "comment", post.id);
    }
    revalidateTag("social-posts",{expire:0});return socialJson({post,shards_awarded:shardReward.awarded,shards_balance:shardReward.balance},{status:201});
  }catch(error){if(error instanceof Error&&error.message==="INVALID_MEDIA")return socialJson({error:"Gambar wajib URL HTTPS publik."},{status:400});return socialError(error);}
}

export async function DELETE(request: Request){try{assertSameOrigin(request);const userId=await requireUserId(request),{id}=await request.json() as {id?:string};if(!id)return socialJson({error:"ID posting diperlukan."},{status:400});await socialQuery("delete from social_posts where id=$1 and author_id=$2",[id,userId]);revalidateTag("social-posts",{expire:0});return socialJson({success:true});}catch(error){return socialError(error);}}
