"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Activity,
  FolderKanban,
  LayoutDashboard,
  Menu,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { useScenarios } from "@/context/ScenarioContext";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Dashboard",
    description: "KPI & distribusi anggaran",
    icon: LayoutDashboard,
  },
  {
    href: "/scenarios",
    label: "Skenario & Pos",
    description: "Tahap, pos, & import/export",
    icon: FolderKanban,
  },
  {
    href: "/simulator",
    label: "Simulator & Komparasi",
    description: "What-If & 3 strategi alokasi",
    icon: SlidersHorizontal,
  },
  {
    href: "/sensitivity",
    label: "Analisis Sensitivitas",
    description: "Kurva -30%..+30% & Tipping Point",
    icon: Activity,
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { scenarios, activeScenario, selectScenario } = useScenarios();

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              FundOptima
            </p>
            <p className="text-xs text-slate-400">Alokasi Anggaran Dinamis</p>
          </div>
        </div>

        {/* Active Scenario Switcher */}
        <div className="px-4 pt-4 pb-2">
          <label
            htmlFor="sidebar-scenario-select"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
          >
            Skenario Aktif
          </label>
          <select
            id="sidebar-scenario-select"
            value={activeScenario.id}
            onChange={(e) => selectScenario(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {scenarios.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1.5" aria-label="Menu Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-start gap-3 rounded-xl px-3.5 py-2.5 transition-colors ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-5 w-5 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight">
                    {item.label}
                  </div>
                  <div
                    className={`text-xs mt-0.5 truncate ${
                      active ? "text-emerald-100" : "text-slate-400"
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800 text-xs text-slate-400">
          <p className="font-medium text-slate-300">Priority Water-Filling</p>
          <p className="mt-0.5">Tugas Akhir PUPM</p>
        </div>
      </aside>

      {/* Mobile Top Navbar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600">
            <Wallet className="h-4 w-4 text-white" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight">FundOptima</span>
            <span className="block text-[11px] text-slate-400 leading-none">
              Alokasi Anggaran Dinamis
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
          aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] bg-slate-900 text-slate-100 h-full flex flex-col p-4 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600">
                  <Wallet className="h-4 w-4 text-white" />
                </div>
                <span className="font-bold text-white">FundOptima</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="mobile-scenario-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
              >
                Skenario Aktif
              </label>
              <select
                id="mobile-scenario-select"
                value={activeScenario.id}
                onChange={(e) => selectScenario(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-100"
              >
                {scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>

            <nav className="mt-4 space-y-1.5 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-emerald-600 text-white"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
