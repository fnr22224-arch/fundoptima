import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { ScenarioProvider } from "@/context/ScenarioContext";

export const metadata: Metadata = {
  title: "FundOptima — Pengalokasi Anggaran Multi-Pos & Multi-Tahap",
  description:
    "Dynamic Budget & Grant/Fund Allocation Engine dengan Priority Queue, Water-Filling, Komparasi Strategi, dan Analisis Sensitivitas Tipping Point.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <ScenarioProvider>
          <AppShell>{children}</AppShell>
        </ScenarioProvider>
      </body>
    </html>
  );
}
