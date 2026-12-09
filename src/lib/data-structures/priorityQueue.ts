import type { BudgetProposal } from "@/types/budget";

/**
 * Implementasi struktur data Binary Heap Priority Queue generik berbasis array.
 * Elemen dengan nilai komparator terkecil (< 0) berada di puncak heap (root).
 *
 * Kompleksitas:
 * - enqueue: Waktu O(log n), Ruang O(1) tambahan
 * - dequeue: Waktu O(log n), Ruang O(1) tambahan
 * - peek / size / isEmpty: Waktu O(1)
 * - Ruang total: O(n)
 */
export class PriorityQueue<T> {
  private readonly heap: T[] = [];
  private readonly comparator: (a: T, b: T) => number;

  constructor(comparator: (a: T, b: T) => number, initialItems: readonly T[] = []) {
    this.comparator = comparator;
    if (initialItems.length > 0) {
      this.heap.push(...initialItems);
      this.heapify();
    }
  }

  /** Mengembalikan jumlah elemen saat ini. Kompleksitas: O(1). */
  public size(): number {
    return this.heap.length;
  }

  /** Mengecek apakah antrean kosong. Kompleksitas: O(1). */
  public isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /** Melihat elemen prioritas tertinggi tanpa menghapusnya. Kompleksitas: O(1). */
  public peek(): T | undefined {
    return this.heap[0];
  }

  /** Menambahkan elemen baru ke dalam heap. Kompleksitas: O(log n). */
  public enqueue(item: T): void {
    this.heap.push(item);
    this.siftUp(this.heap.length - 1);
  }

  /** Mengeluarkan dan mengembalikan elemen prioritas tertinggi. Kompleksitas: O(log n). */
  public dequeue(): T | undefined {
    if (this.heap.length === 0) {
      return undefined;
    }
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  /** Mengembalikan salinan elemen terurut tanpa mengubah heap asli. Kompleksitas: O(n log n). */
  public toSortedArray(): T[] {
    const clone = new PriorityQueue<T>(this.comparator, this.heap);
    const out: T[] = [];
    while (!clone.isEmpty()) {
      const next = clone.dequeue();
      if (next !== undefined) {
        out.push(next);
      }
    }
    return out;
  }

  private heapify(): void {
    for (let i = Math.floor(this.heap.length / 2) - 1; i >= 0; i -= 1) {
      this.siftDown(i);
    }
  }

  private siftUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (this.comparator(this.heap[idx], this.heap[parentIdx]) < 0) {
        this.swap(idx, parentIdx);
        idx = parentIdx;
      } else {
        break;
      }
    }
  }

  private siftDown(index: number): void {
    let idx = index;
    const len = this.heap.length;

    while (true) {
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;
      let smallest = idx;

      if (left < len && this.comparator(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < len && this.comparator(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== idx) {
        this.swap(idx, smallest);
        idx = smallest;
      } else {
        break;
      }
    }
  }

  private swap(i: number, j: number): void {
    const tmp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = tmp;
  }
}

/**
 * Komparator deterministik untuk pos anggaran:
 * 1. priorityTier ASC (1 Kritis lebih tinggi dari 4 Opsional)
 * 2. priorityWeight DESC (bobot strategis lebih besar didahulukan)
 * 3. Abjad name ASC, lalu id ASC sebagai tie-breaker deterministik.
 *
 * Kompleksitas: Waktu O(1), Ruang O(1).
 */
export function compareProposalPriority(
  a: BudgetProposal,
  b: BudgetProposal
): number {
  if (a.priorityTier !== b.priorityTier) {
    return a.priorityTier - b.priorityTier;
  }
  if (a.priorityWeight !== b.priorityWeight) {
    return b.priorityWeight - a.priorityWeight;
  }
  const nameCmp = a.name.localeCompare(b.name, "id");
  if (nameCmp !== 0) {
    return nameCmp;
  }
  return a.id.localeCompare(b.id);
}
