import { requireUserId } from "@/lib/social/auth";
import { socialError, socialJson } from "@/lib/social/http";
import { listShopCatalog } from "@/lib/rewards/ledger";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    // Katalog bisa dilihat publik; jika login ikut mengembalikan saldo & status dimiliki.
    const userId = await requireUserId(request).catch(() => null);
    const catalog = await listShopCatalog(userId);
    return socialJson(catalog, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return socialError(error);
  }
}
