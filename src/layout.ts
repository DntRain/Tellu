import { Document } from "./document";

export type LayoutMode = "horizontal" | "vertical";

export interface CellPos {
  col: number;
  row: number;
}

/**
 * 横排：\n → 新行（row++, col=0）。col = 行内字符位置，row = 行号。
 * 竖排：\n → 新列（col++, row=0）。col = 列号（0=最右），row = 列内字符位置。
 */
export class LayoutEngine {
  mode: LayoutMode;
  private positions: CellPos[] = [];
  private lineStarts: number[] = [0];  // 主轴每"行/列"的起始字符索引
  private lineSizes: number[] = [1];   // 次轴每"行/列"的显示长度
  private _totalLines = 1;
  private doc: Document;

  constructor(doc: Document, mode: LayoutMode = "horizontal") {
    this.doc = doc;
    this.mode = mode;
    this.rebuild();
  }

  rebuild(): void {
    const n = this.doc.length;
    const horiz = this.mode === "horizontal";
    this.positions = new Array(n + 1);
    this.lineStarts = [0];
    this.lineSizes = [];
    let major = 0, minor = 0;

    for (let i = 0; i < n; i++) {
      this.positions[i] = horiz ? { row: major, col: minor } : { col: major, row: minor };
      if (this.doc.charAt(i) === "\n") {
        major++; minor = 0;
        this.lineStarts[major] = i + 1;
      } else {
        minor++;
      }
    }
    this.positions[n] = horiz ? { row: major, col: minor } : { col: major, row: minor };
    this._totalLines = major + 1;

    this.lineSizes = new Array(this._totalLines).fill(0);
    for (let i = 0; i <= n; i++) {
      const { col, row } = this.positions[i];
      const line   = horiz ? row : col;
      const offset = horiz ? col : row;
      if (offset + 1 > this.lineSizes[line]) this.lineSizes[line] = offset + 1;
    }
    for (let l = 0; l < this._totalLines; l++) {
      if (this.lineSizes[l] < 1) this.lineSizes[l] = 1;
    }
  }

  indexToCell(index: number): CellPos {
    return this.positions[Math.max(0, Math.min(index, this.doc.length))];
  }

  cellToIndex(col: number, row: number): number {
    const horiz = this.mode === "horizontal";
    const line   = horiz ? row : col;
    const offset = horiz ? col : row;
    if (line < 0) return 0;
    if (line >= this._totalLines) return this.doc.length;
    const start = this.lineStarts[line] ?? 0;
    let best = start;
    for (let i = start; i <= this.doc.length; i++) {
      const p = this.positions[i];
      const pLine   = horiz ? p.row : p.col;
      const pOffset = horiz ? p.col : p.row;
      if (pLine !== line) break;
      best = i;
      if (pOffset >= offset) return i;
    }
    return best;
  }

  /** 返回该索引所在的主轴编号（横排=行号，竖排=列号）*/
  getLineOf(index: number): number {
    const p = this.indexToCell(index);
    return this.mode === "horizontal" ? p.row : p.col;
  }

  lineStart(line: number): number {
    if (line < 0) return 0;
    return this.lineStarts[line] ?? this.doc.length;
  }

  lineEnd(line: number): number {
    if (line < 0) return 0;
    const horiz = this.mode === "horizontal";
    const start = this.lineStarts[line] ?? 0;
    let last = start;
    for (let i = start; i <= this.doc.length; i++) {
      const p = this.positions[i];
      const pLine = horiz ? p.row : p.col;
      if (pLine !== line) break;
      if (i < this.doc.length && this.doc.charAt(i) === "\n") return i;
      last = i;
    }
    return last;
  }

  lineDisplaySize(line: number): number {
    return this.lineSizes[line] ?? 1;
  }

  totalLines(): number {
    return this._totalLines;
  }
}
