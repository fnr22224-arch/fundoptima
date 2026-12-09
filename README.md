# FundOptima — Dynamic Budget & Grant/Fund Allocation Engine

**FundOptima** adalah aplikasi web **Pengalokasi Anggaran Multi-Pos & Multi-Tahap** yang dirancang untuk tugas akhir mata kuliah **Pemrograman untuk Pemecahan Masalah (PUPM)**. Aplikasi ini memodelkan persoalan pengalokasian dana terbatas across multi-tahap (*multi-stage carry-over*) dan multi-pos (*multi-item bounds*) dengan pendekatan struktur data eksplisit, algoritma *Water-Filling* berbobot, evaluasi komparatif multi-strategi, dan analisis sensitivitas *Tipping Point*.

---

## Fitur Utama (4 Menu Aplikasi)

1. **Dashboard (`/`)**
   - 4 Kartu KPI utama: Total Anggaran Tersedia, Total Teralokasi & Persentase Serapan, Dana Hangus & Carry-Over, serta Rasio Pemenuhan Pos Kritis (Tier 1).
   - 3 Grafik interaktif Recharts: Distribusi Alokasi per Divisi, Perbandingan `minNeed` vs `idealNeed` vs Alokasi Aktual per Tahap, dan Aliran Dana Multi-Tahap (Pagu Dasar, Carry-Over, Teralokasi, Hangus).
   - Ringkasan cepat pos berstatus defisit/kritis dan pemilih skenario aktif.

2. **Skenario & Pos Anggaran (`/scenarios`)**
   - Manajemen skenario penuh (buat baru, duplikat, hapus, pindah skenario aktif, reset ke 2 *Preset Seed Data* realistis).
   - Pengaturan Tahap (`BudgetStage`) beserta kebijakan *carry-over* (`FULL`, `PARTIAL` dengan batas persentase, atau `FORFEIT`).
   - CRUD Pos Anggaran (`BudgetProposal`) dengan pencarian, filter tahap/divisi/tier, serta validasi invarian `0 <= minNeed <= idealNeed <= maxCap` dan keunikan `(stageId, name)` *case-insensitive*.
   - **Import JSON** (tervalidasi Zod), **Export JSON**, dan **Export CSV** hasil alokasi lengkap.

3. **Simulator & Komparasi (`/simulator`)**
   - Kontrol *What-If* secara *real-time*: pengali pagu anggaran (`50%`–`150%`), opsi penyaluran surplus Fase 3 hingga `maxCap`, dan *override* sementara kebijakan *carry-over*.
   - Perbandingan objektif 3 strategi pada skenario yang sama:
     - **Priority Water-Filling (Utama)**
     - **Greedy Tier-First**
     - **Proportional Equal**
   - Metrik evaluasi: **Skor Utilitas Strategis (0–100)**, **Jain's Fairness Index (0–1)**, Pemenuhan Pos Kritis, Serapan, dan Dana Hangus.

4. **Analisis Sensitivitas (`/sensitivity`)**
   - Kurva sensitivitas dari variasi pagu **`-30%` hingga `+30%`** (13 titik dengan langkah `5%`).
   - Deteksi **Tipping Point** otomatis menggunakan *binary search* untuk menemukan persentase pemotongan anggaran tepat saat pos kritis `Tier 1` pertama kali gagal memenuhi `minNeed`.

---

## Arsitektur Teknis & Struktur Data / Algoritma

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`)
- **UI & Visualisasi**: Tailwind CSS + Lucide React + Recharts
- **Validasi & Pengujian**: Zod + Vitest
- **Persistensi**: `localStorage` (*hydration-safe*, di-akses setelah *client mount*) tanpa SQLite lokal maupun penulisan ke filesystem server agar siap 1-klik deploy ke Vercel.

### Modul Struktur Data & Algoritma (`src/lib/`)

1. **`PriorityQueue<T>` — Binary Heap (`src/lib/data-structures/priorityQueue.ts`)**
   - Implementasi generik *Binary Heap* (`enqueue`, `dequeue`, `peek`, `size`, `isEmpty`, `toSortedArray`) dengan komparator `compareProposalPriority` (`priorityTier ASC`, lalu `priorityWeight DESC`).
   - Kompleksitas: `enqueue` dan `dequeue` **$O(\log n)$**, `peek` **$O(1)$**, ruang **$O(n)$**.

2. **Multi-Stage Water-Filling & Carry-Over Allocator (`src/lib/algorithms/allocator.ts`)**
   - Memproses tahapan berurutan (`stageOrder ASC`) dengan `effectiveBudget = baseBudget + incomingCarryOver`.
   - **Fase 1 (*Mandatory Floor*)**: Pemenuhan `minNeed` berurutan sesuai `PriorityQueue<T>`.
   - **Fase 2 (*Weighted Water-Filling*)**: Distribusi iteratif sisa dana secara proporsional terhadap `priorityWeight` menuju `idealNeed`, dengan redistribusi sisa (*largest-remainder rounding*) agar tidak ada dana terbuang atau melampaui batas.
   - **Fase 3 (*Surplus & Carry-Over*)**: Opsi penyaluran surplus menuju `maxCap`, diikuti perhitungan `carryOverToNext` dan `forfeitedBudget` sesuai kebijakan tahap (`FULL` / `PARTIAL` / `FORFEIT`).
   - Kompleksitas waktu: **$O(S \cdot (P \log P + P^2))$** (dengan $S$ tahap dan rata-rata $P$ pos per tahap), ruang **$O(N)$**.

3. **Multi-Strategy Comparator (`src/lib/algorithms/strategyComparator.ts`)**
   - Menjalankan `PRIORITY_WATER_FILLING`, `GREEDY_TIER_FIRST`, dan `PROPORTIONAL_EQUAL` lalu mengevaluasi **Skor Utilitas Strategis** serta **Jain's Fairness Index**:
     $$J(x) = \frac{\left(\sum_{i=1}^{n} r_i\right)^2}{n \sum_{i=1}^{n} r_i^2}$$
     dengan $r_i = \text{allocated}_i / \text{idealNeed}_i$ (dibatasi pada $[0, 1]$).

4. **Sensitivity & Tipping-Point Analyzer (`src/lib/algorithms/sensitivityAnalyzer.ts`)**
   - Mengevaluasi 13 skenario variasi anggaran (`-30%` s.d. `+30%`) dan melakukan pencarian biner untuk mengidentifikasi batas presisi pemotongan dana yang memicu defisit pos kritis `Tier 1`.

---

## Menjalankan Secara Lokal

```bash
npm install
npm test        # Menjalankan seluruh unit test Vitest
npm run typecheck
npm run lint
npm run build
npm run dev     # Jalankan server pengembangan di http://localhost:3000
```

## Deploy ke Vercel

Aplikasi ini 100% *stateless* di sisi server (tidak memerlukan database eksternal maupun environment variable khusus):

1. Push repositori proyek ke GitHub/GitLab/Bitbucket atau jalankan `vercel` CLI.
2. Di dashboard Vercel, pilih **Import Project**, gunakan preset **Next.js** bawaan, lalu klik **Deploy**.
