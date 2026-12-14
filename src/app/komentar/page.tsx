import LatestComments from "@/components/LatestComments";

export const revalidate = 300;

export default function KomentarPage() {
  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <LatestComments limit={20} standalone />
    </main>
  );
}
