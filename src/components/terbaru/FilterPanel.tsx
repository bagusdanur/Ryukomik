"use client";
import type { Dispatch, SetStateAction } from "react";
import type { SourceId, TerbaruFilters, UpdateItem } from "@/types/content";
import Button from "@/components/Button";
import CustomSelect from "@/components/ui/CustomSelect";

interface FilterPanelProps {
  showFilter: boolean;
  filters: TerbaruFilters;
  tipe: string;
  status: string;
  genre: string;
  genre2: string;
  setTipe: (value: string) => void;
  setStatus: (value: string) => void;
  setGenre: (value: string) => void;
  setGenre2: (value: string) => void;
  setOrderby: (value: string) => void;
  setPage: Dispatch<SetStateAction<number>>;
  setData: Dispatch<SetStateAction<UpdateItem[]>>;
  setHasMore: Dispatch<SetStateAction<boolean>>;
  fetchData: (page: number, source?: SourceId) => Promise<void>;
}

export default function FilterPanel({
  showFilter,
  filters,
  tipe,
  status,
  genre,
  genre2,
  setTipe,
  setStatus,
  setGenre,
  setGenre2,
  setOrderby,
  setPage,
  setData,
  setHasMore,
  fetchData,
}: FilterPanelProps) {
  if (!showFilter || !filters) return null;

  return (
    <div className="rk-card mb-4 rounded-xl px-3 py-3">
      {/* GRID 2 KOLOM */}
      <div className="grid grid-cols-2 gap-2">
        {/* TIPE */}
        {Boolean(filters.tipe?.length) && (
          <CustomSelect
            size="sm"
            value={tipe}
            onChange={setTipe}
            placeholder="Semua Tipe"
            ariaLabel="Filter Tipe"
            options={(filters.tipe ?? []).map((t) => ({ value: t.value, label: t.label }))}
          />
        )}

        {/* STATUS */}
        {Boolean(filters.status?.length) && (
          <CustomSelect
            size="sm"
            value={status}
            onChange={setStatus}
            placeholder="Semua Status"
            ariaLabel="Filter Status"
            options={(filters.status ?? []).map((s) => ({ value: s.value, label: s.label }))}
          />
        )}

        {/* GENRE 1 */}
        {Boolean(filters.genre?.length) && (
          <CustomSelect
            size="sm"
            value={genre}
            onChange={setGenre}
            placeholder="Semua Genre"
            searchPlaceholder="Cari genre…"
            ariaLabel="Filter Genre 1"
            options={(filters.genre ?? []).map((g) => ({ value: g.value, label: g.label }))}
          />
        )}

        {/* GENRE 2 */}
        {Boolean(filters.genre2?.length) && (
          <CustomSelect
            size="sm"
            value={genre2}
            onChange={setGenre2}
            placeholder="Genre 2"
            searchPlaceholder="Cari genre…"
            ariaLabel="Filter Genre 2"
            options={(filters.genre2 ?? []).map((g) => ({ value: g.value, label: g.label }))}
          />
        )}
      </div>

      {/* RESET BUTTON */}
      <Button
        variant="ghost"
        onClick={() => {
          setOrderby("modified");
          setTipe("");
          setGenre("");
          setGenre2("");
          setStatus("");

          setPage(1);
          setData([]);
          setHasMore(true);

          fetchData(1);
        }}
        className="mt-3 w-full rounded-lg py-2 text-sm font-bold"
      >
        Reset
      </Button>
    </div>
  );
}
