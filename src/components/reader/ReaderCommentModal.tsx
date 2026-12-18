import { FiX } from "react-icons/fi";
import CommentsSupabase from "@/components/CommentsSupabase";

interface ReaderCommentModalProps {
  source: string;
  slugStr: string;
  onClose: () => void;
}

export default function ReaderCommentModal({ source, slugStr, onClose }: ReaderCommentModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-end bg-black/80 backdrop-blur-sm">
      <div className="rk-card flex max-h-[90vh] w-full flex-col rounded-t-2xl border-t border-[var(--line-strong)] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <span className="text-base font-black">Komentar</span>
          <button
            onClick={onClose}
            aria-label="Tutup komentar"
            className="grid h-9 w-9 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <FiX size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          <CommentsSupabase type="chapter" slug={`${source}-${slugStr}`} chapter={slugStr} />
        </div>
      </div>
    </div>
  );
}
