/** Uniform grid rebuilt each tick by counting sort. No allocation after construction. */
export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly start: Int32Array;
  readonly items: Int32Array;
  private readonly cellOf: Int32Array;

  constructor(readonly width: number, readonly height: number, readonly cell: number, capacity: number) {
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(height / cell);
    this.start = new Int32Array(this.cols * this.rows + 1);
    this.items = new Int32Array(capacity);
    this.cellOf = new Int32Array(capacity);
  }

  col(x: number): number {
    const c = (x / this.cell) | 0;
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  row(y: number): number {
    const r = (y / this.cell) | 0;
    return r < 0 ? 0 : r >= this.rows ? this.rows - 1 : r;
  }

  /** Index every i < n for which kind[i] === want. */
  build(n: number, x: Float32Array, y: Float32Array, kind: Uint8Array, want: number): void {
    const { start, items, cellOf, cols } = this;
    start.fill(0);
    for (let i = 0; i < n; i++) {
      if (kind[i] !== want) continue;
      const c = this.row(y[i]) * cols + this.col(x[i]);
      cellOf[i] = c;
      start[c]++;
    }
    let sum = 0;
    for (let c = 0; c < start.length; c++) {
      sum += start[c];
      start[c] = sum;
    }
    for (let i = n - 1; i >= 0; i--) {
      if (kind[i] === want) items[--start[cellOf[i]]] = i;
    }
  }
}
