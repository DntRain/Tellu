import { Document } from "./document";
import { LayoutEngine, LayoutMode } from "./layout";

export interface RendererConfig {
  cellSize: number;
  paddingX: number;
  paddingY: number;
  font: string;
  colorBg: string;
  colorGridEmpty: string;
  colorGrid: string;
  colorText: string;
  colorCursor: string;
  colorCursorBg: string;
  colorSelection: string;
  layoutMode: LayoutMode;
}

export const DEFAULT_CONFIG: RendererConfig = {
  cellSize: 52,
  paddingX: 80,
  paddingY: 60,
  font: "32px 'Noto Serif CJK SC', 'Source Han Serif CN', serif",
  colorBg: "#f5f0e8",
  colorGridEmpty: "#d8cfc0",
  colorGrid: "#a09070",
  colorText: "#2a2a2a",
  colorCursor: "#b89030",
  colorCursorBg: "rgba(190,148,30,0.14)",
  colorSelection: "rgba(190,148,30,0.22)",
  layoutMode: "horizontal",
};

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cfg: RendererConfig;
  private doc: Document;
  private layout: LayoutEngine;
  private dirty = false;

  private cursorPos = 0;
  private anchorPos = 0;
  private scrollX = 0;
  private scrollY = 0;

  private anim: {
    startX: number; startY: number;
    targetX: number; targetY: number;
    startTime: number; duration: number;
  } | null = null;

  constructor(canvas: HTMLCanvasElement, doc: Document, cfg: RendererConfig) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.cfg = cfg;
    this.doc = doc;
    this.layout = new LayoutEngine(doc, cfg.layoutMode);
  }

  // ── 坐标辅助 ─────────────────────────────────────────────────────────

  private get cs(): number { return this.cfg.cellSize; }
  private get px(): number { return this.cfg.paddingX; }
  private get py(): number { return this.cfg.paddingY; }
  private get horiz(): boolean { return this.cfg.layoutMode === "horizontal"; }

  /** 格子左边缘的屏幕 X（已含 scroll）*/
  private cellLeft(col: number): number {
    return this.horiz
      ? this.px + col * this.cs - this.scrollX
      : this.px - col * this.cs - this.cs - this.scrollX;
  }

  /** 格子顶边缘的屏幕 Y（已含 scroll）*/
  private cellTop(row: number): number {
    return this.py + row * this.cs - this.scrollY;
  }

  /** 格子中心屏幕坐标（文档空间，不含 scroll，用于 center 计算）*/
  private cellCenterDoc(col: number, row: number): { x: number; y: number } {
    const x = this.horiz
      ? this.px + col * this.cs + this.cs / 2
      : this.px - col * this.cs - this.cs / 2;
    const y = this.py + row * this.cs + this.cs / 2;
    return { x, y };
  }

  // ── Tab switching ─────────────────────────────────────────────────────

  getViewState() {
    return { scrollX: this.scrollX, scrollY: this.scrollY, cursor: this.cursorPos, anchor: this.anchorPos };
  }

  setDocument(doc: Document, state?: ReturnType<Renderer["getViewState"]>): void {
    this.doc = doc;
    this.layout = new LayoutEngine(doc, this.cfg.layoutMode);
    this.dirty = false;
    this.anim = null;
    if (state) {
      this.scrollX = state.scrollX;
      this.scrollY = state.scrollY;
      this.cursorPos = Math.min(state.cursor, doc.length);
      this.anchorPos = Math.min(state.anchor, doc.length);
    } else {
      this.scrollX = 0; this.scrollY = 0;
      this.cursorPos = 0; this.anchorPos = 0;
      this.centerOnCursor();
    }
  }

  markDirty(): void { this.dirty = true; }

  updateConfig(cfg: Partial<RendererConfig>): void {
    Object.assign(this.cfg, cfg);
  }

  setLayoutMode(mode: LayoutMode): void {
    this.cfg.layoutMode = mode;
    this.layout.mode = mode;
    this.layout.rebuild();
    this.dirty = false;
    this.centerOnCursor();
  }

  getLayoutMode(): LayoutMode { return this.cfg.layoutMode; }

  private ensureLayout(): void {
    if (this.dirty) { this.layout.rebuild(); this.dirty = false; }
  }

  // ── Cursor & selection ────────────────────────────────────────────────

  setCursor(pos: number, extend = false): void {
    this.cursorPos = Math.max(0, Math.min(pos, this.doc.length));
    if (!extend) this.anchorPos = this.cursorPos;
    this.ensureCursorVisible();
  }

  setAnchor(pos: number): void {
    this.anchorPos = Math.max(0, Math.min(pos, this.doc.length));
    this.cursorPos = this.anchorPos;
  }

  getCursor(): number { return this.cursorPos; }

  getSelection(): { start: number; end: number } | null {
    if (this.anchorPos === this.cursorPos) return null;
    return {
      start: Math.min(this.anchorPos, this.cursorPos),
      end:   Math.max(this.anchorPos, this.cursorPos),
    };
  }

  clearSelection(): void { this.anchorPos = this.cursorPos; }

  // ── Navigation ────────────────────────────────────────────────────────

  moveCursorUp(extend: boolean): void {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    if (row === 0) return;
    this.setCursor(this.layout.cellToIndex(col, row - 1), extend);
  }

  moveCursorDown(extend: boolean): void {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    if (this.horiz) {
      if (row >= this.layout.totalLines() - 1) return;
      this.setCursor(this.layout.cellToIndex(col, row + 1), extend);
    } else {
      if (row >= this.layout.lineDisplaySize(col) - 1) return;
      this.setCursor(this.layout.cellToIndex(col, row + 1), extend);
    }
  }

  /** 横排：前一字符；竖排：屏幕向左（下一列）*/
  moveCursorLeft(extend: boolean): void {
    this.ensureLayout();
    if (this.horiz) {
      const sel = this.getSelection();
      if (sel && !extend) { this.setCursor(sel.start, false); return; }
      if (this.cursorPos <= 0) return;
      this.setCursor(this.cursorPos - 1, extend);
    } else {
      const { col, row } = this.layout.indexToCell(this.cursorPos);
      if (col >= this.layout.totalLines() - 1) return;
      this.setCursor(this.layout.cellToIndex(col + 1, row), extend);
    }
  }

  /** 横排：后一字符；竖排：屏幕向右（上一列）*/
  moveCursorRight(extend: boolean): void {
    this.ensureLayout();
    if (this.horiz) {
      const sel = this.getSelection();
      if (sel && !extend) { this.setCursor(sel.end, false); return; }
      if (this.cursorPos >= this.doc.length) return;
      this.setCursor(this.cursorPos + 1, extend);
    } else {
      const { col, row } = this.layout.indexToCell(this.cursorPos);
      if (col <= 0) return;
      this.setCursor(this.layout.cellToIndex(col - 1, row), extend);
    }
  }

  moveCursorHome(extend: boolean): void {
    this.ensureLayout();
    const line = this.layout.getLineOf(this.cursorPos);
    this.setCursor(this.layout.lineStart(line), extend);
  }

  moveCursorEnd(extend: boolean): void {
    this.ensureLayout();
    const line = this.layout.getLineOf(this.cursorPos);
    this.setCursor(this.layout.lineEnd(line), extend);
  }

  // ── Viewport ──────────────────────────────────────────────────────────

  resize(width: number, height: number): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = width + "px";
    this.canvas.style.height = height + "px";
    this.ctx.scale(dpr, dpr);
  }

  viewWidth(): number { return this.canvas.offsetWidth; }
  viewHeight(): number { return this.canvas.offsetHeight; }

  private ensureCursorVisible(): void {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    const cs = this.cs, vw = this.viewWidth(), vh = this.viewHeight();
    const left   = this.cellLeft(col);
    const right  = left + cs;
    const top    = this.cellTop(row);
    const bottom = top + cs;
    if (left < 0)         this.scrollX += left - cs;
    else if (right > vw)  this.scrollX += right - vw + cs;
    if (top < 0)          this.scrollY += top - cs;
    else if (bottom > vh) this.scrollY += bottom - vh + cs;
  }

  scroll(deltaX: number, deltaY: number): void {
    this.scrollX += deltaX;
    this.scrollY += deltaY;
  }

  centerOnCursor(): void {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    const { x, y } = this.cellCenterDoc(col, row);
    this.scrollX = x - this.viewWidth() / 2;
    this.scrollY = y - this.viewHeight() / 2;
  }

  hitTest(x: number, y: number): number {
    this.ensureLayout();
    const col = this.horiz
      ? Math.floor((x + this.scrollX - this.px) / this.cs)
      : Math.floor((this.px - this.scrollX - x) / this.cs);
    const row = Math.floor((y + this.scrollY - this.py) / this.cs);
    if (col < 0 || row < 0) return -1;
    return this.layout.cellToIndex(col, row);
  }

  // ── Focus animation ───────────────────────────────────────────────────

  focusCenter(): void {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    const { x, y } = this.cellCenterDoc(col, row);
    this.anim = {
      startX: this.scrollX, startY: this.scrollY,
      targetX: x - this.viewWidth() / 2,
      targetY: y - this.viewHeight() / 2,
      startTime: performance.now(), duration: 420,
    };
  }

  tickAnimation(): boolean {
    const a = this.anim;
    if (!a) return false;
    const t = Math.min((performance.now() - a.startTime) / a.duration, 1);
    const e = easeOutQuart(t);
    this.scrollX = a.startX + (a.targetX - a.startX) * e;
    this.scrollY = a.startY + (a.targetY - a.startY) * e;
    if (t >= 1) { this.scrollX = a.targetX; this.scrollY = a.targetY; this.anim = null; return false; }
    return true;
  }

  isAnimating(): boolean { return this.anim !== null; }

  getAnchor(): number { return this.anchorPos; }

  /** 返回光标格的屏幕位置（相对于 canvas 左上角）*/
  getCursorRect(): { left: number; top: number; size: number } {
    this.ensureLayout();
    const { col, row } = this.layout.indexToCell(this.cursorPos);
    return { left: this.cellLeft(col), top: this.cellTop(row), size: this.cs };
  }

  // ── Render ────────────────────────────────────────────────────────────

  render(): void {
    this.ensureLayout();
    const { colorBg, colorGridEmpty, colorGrid, colorText, colorSelection, font } = this.cfg;
    const cs = this.cs, px = this.px, py = this.py;
    const vw = this.viewWidth(), vh = this.viewHeight();
    const sx = this.scrollX, sy = this.scrollY;
    const horiz = this.horiz;

    this.ctx.fillStyle = colorBg;
    this.ctx.fillRect(0, 0, vw, vh);

    // 可见行范围（Y轴，两种排版相同）
    const firstRow = Math.floor((sy - py) / cs) - 1;
    const lastRow  = Math.ceil((sy + vh - py) / cs) + 1;

    // 可见列范围（X轴，方向因排版而异）
    let xLineMin: number, xLineMax: number;
    if (horiz) {
      xLineMin = Math.floor((sx - px) / cs) - 1;
      xLineMax = Math.ceil((sx + vw - px) / cs) + 1;
    } else {
      xLineMin = Math.floor((px - sx - vw) / cs) - 1;
      xLineMax = Math.ceil((px - sx) / cs) + 1;
    }

    const totalLines = this.layout.totalLines();
    const sel = this.getSelection();

    // ── 1. 无限背景方格（浅色）───────────────────────────────────────────
    this.ctx.strokeStyle = colorGridEmpty;
    this.ctx.lineWidth = 0.5;
    this.ctx.beginPath();
    for (let r = firstRow; r <= lastRow; r++) {
      const y = py + r * cs - sy;
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(vw, y);
    }
    for (let c = xLineMin; c <= xLineMax; c++) {
      const x = horiz ? (px + c * cs - sx) : (px - c * cs - sx);
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, vh);
    }
    this.ctx.stroke();

    // ── 2. 选中高亮 ────────────────────────────────────────────────────────
    if (sel) {
      this.ctx.fillStyle = colorSelection;
      for (let l = 0; l < totalLines; l++) {
        const lStart = this.layout.lineStart(l);
        const lEnd   = this.layout.lineEnd(l);
        const sStart = Math.max(sel.start, lStart);
        const sEnd   = Math.min(sel.end, lEnd + 1);
        if (sStart >= sEnd) continue;
        for (let i = sStart; i < sEnd; i++) {
          const { col, row } = this.layout.indexToCell(i);
          this.ctx.fillRect(this.cellLeft(col), this.cellTop(row), cs, cs);
        }
      }
    }

    // ── 3. 放射状光晕（无选区时）──────────────────────────────────────────
    if (!sel) {
      const { col: cc, row: cr } = this.layout.indexToCell(this.cursorPos);
      const maxRadius = 5, baseOpacity = 0.22;
      for (let dc = -maxRadius; dc <= maxRadius; dc++) {
        for (let dr = -maxRadius; dr <= maxRadius; dr++) {
          const dist = Math.sqrt(dc * dc + dr * dr);
          if (dist > maxRadius) continue;
          const t = 1 - dist / maxRadius;
          const opacity = baseOpacity * t * t;
          if (opacity < 0.004) continue;
          const cl = this.cellLeft(cc + dc);
          const ct = this.cellTop(cr + dr);
          if (cl + cs < 0 || cl > vw || ct + cs < 0 || ct > vh) continue;
          this.ctx.fillStyle = `rgba(190,148,30,${opacity.toFixed(3)})`;
          this.ctx.fillRect(cl, ct, cs, cs);
        }
      }
    }

    // ── 4. 内容格深色边框 ──────────────────────────────────────────────────
    this.ctx.strokeStyle = colorGrid;
    this.ctx.lineWidth = 0.8;
    for (let l = 0; l < totalLines; l++) {
      const size = this.layout.lineDisplaySize(l);
      if (horiz) {
        // 横排：每行横向延伸
        const ry = py + l * cs - sy;
        if (ry + cs < 0 || ry > vh) continue;
        this.ctx.beginPath();
        this.ctx.moveTo(px - sx,              ry);
        this.ctx.lineTo(px + size * cs - sx,  ry);
        this.ctx.moveTo(px - sx,              ry + cs);
        this.ctx.lineTo(px + size * cs - sx,  ry + cs);
        for (let off = 0; off <= size; off++) {
          const x = px + off * cs - sx;
          this.ctx.moveTo(x, ry);
          this.ctx.lineTo(x, ry + cs);
        }
      } else {
        // 竖排：每列纵向延伸
        const cellRight = px - l * cs - sx;
        if (cellRight <= 0 || cellRight - cs >= vw) continue;
        const top = py - sy;
        const bot = py + size * cs - sy;
        this.ctx.beginPath();
        this.ctx.moveTo(cellRight,      top);
        this.ctx.lineTo(cellRight,      bot);
        this.ctx.moveTo(cellRight - cs, top);
        this.ctx.lineTo(cellRight - cs, bot);
        for (let off = 0; off <= size; off++) {
          const ry = py + off * cs - sy;
          this.ctx.moveTo(cellRight - cs, ry);
          this.ctx.lineTo(cellRight,      ry);
        }
      }
      this.ctx.stroke();
    }

    // ── 5. 文字 ───────────────────────────────────────────────────────────
    this.ctx.font = font;
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillStyle = colorText;

    for (let i = 0; i < this.doc.length; i++) {
      const ch = this.doc.charAt(i);
      if (ch === "\n") continue;
      const { col, row } = this.layout.indexToCell(i);
      const cx = this.cellLeft(col) + cs / 2;
      const cy = this.cellTop(row)  + cs / 2;
      if (cx < -cs || cx > vw + cs || cy < -cs || cy > vh + cs) continue;
      this.ctx.fillText(ch, cx, cy);
    }
  }
}
