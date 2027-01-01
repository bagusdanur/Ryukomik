import type { Metadata } from "next";
import InstallAppClient from "./InstallAppClient";

export const metadata: Metadata = {
  title: "Install & Update Aplikasi Web Ryukomik v1",
  description:
    "Install atau update aplikasi web Ryukomik ke versi baru (v1.ryukomik.com) dalam satu klik dengan ikon baru yang rapi.",
};

export default function InstallPage() {
  return <InstallAppClient />;
}
