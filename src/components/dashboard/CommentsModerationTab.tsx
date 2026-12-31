"use client";

import Link from "next/link";
import {
  FiBookOpen,
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
  FiMessageCircle,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import { Avatar, getContentLink, PER_PAGE, timeAgo } from "./dashboardUtils";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashEmpty,
  DashFilterBar,
  DashIconBtn,
  DashInput,
  DashPageHeader,
} from "./ui";

type ModeratedComment = {
  id: string;
  slug?: string | null;
  chapter?: string | number | null;
  author_name?: string | null;
  avatar_url?: string | null;
  created_at?: string | null;
  is_spoiler?: boolean;
  content?: string | null;
};

type CommentsModerationTabProps = {
  comments: ModeratedComment[];
  commentsLoading: boolean;
  commentFilter: string;
  commentSearch: string;
  commentPage: number;
  commentTotal: number;
  deleteLoading?: string | null;
  fetchComments: () => void;
  setCommentFilter: (filter: string) => void;
  setCommentSearch: (search: string) => void;
  setCommentPage: (page: number | ((page: number) => number)) => void;
  deleteComment: (id: string) => void;
};

export default function CommentsModerationTab({
  comments,
  commentsLoading,
  commentFilter,
  commentSearch,
  commentPage,
  commentTotal,
  deleteLoading,
  fetchComments,
  setCommentFilter,
  setCommentSearch,
  setCommentPage,
  deleteComment,
}: CommentsModerationTabProps) {
  const totalPages = Math.max(1, Math.ceil(commentTotal / PER_PAGE));

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="User & Moderasi"
        title="Moderasi Komentar"
        description={`${commentTotal.toLocaleString("id-ID")} komentar ditemukan`}
        actions={
          <DashIconBtn
            onClick={fetchComments}
            disabled={commentsLoading}
            aria-label="Muat ulang komentar"
          >
            <FiRefreshCw
              size={15}
              className={commentsLoading ? "animate-spin" : ""}
            />
          </DashIconBtn>
        }
      />

      <DashCard className="space-y-3 p-3.5">
        <div className="relative">
          <FiSearch
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]"
          />
          <DashInput
            type="search"
            value={commentSearch}
            onChange={(event) => {
              setCommentSearch(event.target.value);
              setCommentPage(1);
            }}
            placeholder="Cari isi komentar..."
            className="pl-10"
          />
        </div>
        <DashFilterBar
          value={commentFilter}
          onChange={(next) => {
            setCommentFilter(next);
            setCommentPage(1);
          }}
          options={[
            { id: "all", label: "Semua" },
            { id: "spoiler", label: "Spoiler" },
          ]}
        />
      </DashCard>

      {commentsLoading ? (
        <div className="flex items-center justify-center py-14">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        </div>
      ) : comments.length === 0 ? (
        <DashEmpty
          icon={<FiMessageCircle size={20} />}
          title="Tidak ada komentar ditemukan"
          description="Coba ubah kata kunci pencarian atau filter."
        />
      ) : (
        <div className="space-y-2.5">
          {comments.map((comment) => {
            const contentLink = getContentLink(comment.slug || "");

            return (
              <div
                key={comment.id}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  comment.is_spoiler
                    ? "border-rose-500/30 bg-rose-500/[0.04]"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      name={comment.author_name || ""}
                      url={comment.avatar_url || ""}
                      size={34}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                          {comment.author_name ?? "Anonim"}
                        </p>
                        {comment.is_spoiler && (
                          <DashBadge tone="bad">Spoiler</DashBadge>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--muted-soft)]">
                        {timeAgo(comment.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {contentLink && (
                      <Link
                        href={contentLink}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                        title="Buka lokasi komentar"
                      >
                        <FiExternalLink size={14} />
                      </Link>
                    )}
                    <DashBtn
                      size="sm"
                      variant="danger"
                      onClick={() => deleteComment(comment.id)}
                      disabled={deleteLoading === comment.id}
                      aria-label="Hapus komentar"
                    >
                      {deleteLoading === comment.id ? (
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-300 border-t-transparent" />
                      ) : (
                        <FiTrash2 size={13} />
                      )}
                    </DashBtn>
                  </div>
                </div>

                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--muted)]">
                  {comment.content}
                </p>

                {(comment.slug || comment.chapter) && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-soft)]">
                    <FiBookOpen size={11} className="shrink-0" />
                    <p className="truncate">
                      {comment.slug ?? ""}
                      {comment.chapter ? ` · Ch. ${comment.chapter}` : ""}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!commentsLoading && comments.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <DashBtn
            size="sm"
            variant="ghost"
            onClick={() => setCommentPage((page) => Math.max(1, page - 1))}
            disabled={commentPage <= 1}
          >
            <FiChevronLeft size={14} /> Prev
          </DashBtn>
          <span className="text-[12px] tabular-nums text-[var(--muted-soft)]">
            Halaman {commentPage} / {totalPages}
          </span>
          <DashBtn
            size="sm"
            variant="ghost"
            onClick={() =>
              setCommentPage((page) => Math.min(totalPages, page + 1))
            }
            disabled={commentPage >= totalPages}
          >
            Next <FiChevronRight size={14} />
          </DashBtn>
        </div>
      )}
    </div>
  );
}
