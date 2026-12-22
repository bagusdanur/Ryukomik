import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ReadingMode = "full" | "single" | "double";
export type ImageScaling = "fitwidth" | "fitscreen" | "original";
export type PageSpacing = "none" | "small" | "medium" | "webtoon";
export type PageWidth = "full" | "wide" | "comfortable" | "compact";

export interface ReaderSettingsState {
  autoNext: boolean;
  scrollSpeed: number;
  tapScrollAmount: number;
  readingMode: ReadingMode;
  imageScaling: ImageScaling;
  pageSpacing: PageSpacing;
  pageWidth: PageWidth;
  brightness: number;
  rememberScroll: boolean;

  // Actions
  setAutoNext: (val: boolean) => void;
  setScrollSpeed: (val: number) => void;
  setTapScrollAmount: (val: number) => void;
  setReadingMode: (val: ReadingMode) => void;
  setImageScaling: (val: ImageScaling) => void;
  setPageSpacing: (val: PageSpacing) => void;
  setPageWidth: (val: PageWidth) => void;
  setBrightness: (val: number) => void;
  setRememberScroll: (val: boolean) => void;
}

export const useReaderStore = create<ReaderSettingsState>()(
  persist(
    (set) => ({
      autoNext: false,
      scrollSpeed: 10,
      tapScrollAmount: 400,
      readingMode: "full",
      imageScaling: "fitwidth",
      pageSpacing: "none",
      pageWidth: "full",
      brightness: 100,
      rememberScroll: true,

      setAutoNext: (val) => set({ autoNext: val }),
      setScrollSpeed: (val) => set({ scrollSpeed: val }),
      setTapScrollAmount: (val) => set({ tapScrollAmount: val }),
      setReadingMode: (val) => set({ readingMode: val }),
      setImageScaling: (val) => set({ imageScaling: val }),
      setPageSpacing: (val) => set({ pageSpacing: val }),
      setPageWidth: (val) => set({ pageWidth: val }),
      setBrightness: (val) => set({ brightness: Math.max(40, Math.min(100, Math.round(val))) }),
      setRememberScroll: (val) => set({ rememberScroll: val }),
    }),
    {
      name: "reader-settings",
    },
  ),
);
