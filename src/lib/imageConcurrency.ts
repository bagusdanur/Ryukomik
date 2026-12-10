// Pembatas konkurensi untuk jalur gambar.
//
// Setiap permintaan gambar menahan buffer sampai 12 MB di memori. Tanpa batas,
// scrape bot bisa membuka puluhan permintaan serentak dan memori proses Next
// melonjak sampai seluruh RAM VPS habis (pernah membuat host tumbang). Antrean
// ini menjaga paling banyak N fetch berjalan bersamaan; sisanya menunggu, bukan
// ditolak, supaya pembaca normal tidak melihat error.
const MAX_CONCURRENT = Math.max(1, Number(process.env.IMAGE_FETCH_CONCURRENCY || 8));

let active = 0;
const waiters: Array<() => void> = [];

export async function withImageSlot<T>(fn: () => Promise<T>): Promise<T> {
  while (active >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
    const next = waiters.shift();
    if (next) next();
  }
}

export function imageSlotStats() {
  return { active, waiting: waiters.length, max: MAX_CONCURRENT };
}
