import "server-only";

/**
 * Shared in-memory cache registry untuk route `/api/comments`.
 * Dipisahkan agar `/api/rewards/inventory/equip` bisa langsung mengosongkan cache
 * ketika user mengganti gelembung komentar, warna nama, border, atau gelar.
 */
declare global {
  var __ryukomikCommentsCache: Map<string, { at: number; data: unknown[] }> | undefined;
  var __ryukomikCommentsRequests: Map<string, Promise<unknown[]>> | undefined;
}

export function getCommentsCacheStore() {
  if (!globalThis.__ryukomikCommentsCache) {
    globalThis.__ryukomikCommentsCache = new Map();
  }
  if (!globalThis.__ryukomikCommentsRequests) {
    globalThis.__ryukomikCommentsRequests = new Map();
  }
  return {
    cache: globalThis.__ryukomikCommentsCache,
    requests: globalThis.__ryukomikCommentsRequests,
  };
}

export function clearAllCommentsCache() {
  const { cache, requests } = getCommentsCacheStore();
  cache.clear();
  requests.clear();
}
