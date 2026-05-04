import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

// ── i18n ───────────────────────────────────────────────────────────────

type Lang = "zh" | "ja" | "en";

const i18n: Record<Lang, Record<string, string>> = {
  zh: {
    menuFile: "文件", menuEdit: "编辑", menuView: "视图",
    actionNewTab: "新建标签页", actionOpen: "打开文件…",
    actionSave: "保存", actionSaveAs: "另存为…", actionCloseTab: "关闭标签页",
    actionUndo: "撤销", actionRedo: "重做", actionSelectAll: "全选",
    actionFocusCenter: "回位", actionTypewriter: "打字聚焦",
    actionZoomIn: "放大", actionZoomOut: "缩小",
    actionToggleTheme: "切换主题",
    actionToVert: "竖排文字", actionToHoriz: "横排文字",
    charSuffix: " 字", untitled: "未命名",
    welcomeSub: "方格文络", welcomeStart: "开始写作", welcomeSkip: "跳过",
    scFile: "文件", scEdit: "编辑", scView: "视图", scNavHead: "导航与鼠标",
    scNewTab: "新建标签页", scOpen: "打开文件", scSave: "保存",
    scSaveAs: "另存为", scCloseTab: "关闭标签页",
    scUndo: "撤销", scRedo: "重做", scSelectAll: "全选",
    scCenter: "回位居中（带动效）", scTypewriter: "打字聚焦模式",
    scZoomIn: "放大", scZoomOut: "缩小", scThemeLayout: "切换主题 / 排版",
    scViewMenu: "View 菜单",
    scArrows: "移动光标", scHomeEnd: "行首 / 行尾",
    kbdLeftDrag: "左键拖拽", scLeftDrag: "选中文字",
    kbdMidDrag: "中键拖拽", scMidDrag: "平移画布",
    kbdWheel: "滚轮", scWheel: "纵向滚动",
    kbdShiftWheel: "Shift 滚轮", scShiftWheel: "横向滚动",
  },
  ja: {
    menuFile: "ファイル", menuEdit: "編集", menuView: "表示",
    actionNewTab: "新しいタブ", actionOpen: "開く…",
    actionSave: "保存", actionSaveAs: "別名で保存…", actionCloseTab: "タブを閉じる",
    actionUndo: "元に戻す", actionRedo: "やり直す", actionSelectAll: "すべて選択",
    actionFocusCenter: "中央に戻す", actionTypewriter: "タイプライター",
    actionZoomIn: "拡大", actionZoomOut: "縮小",
    actionToggleTheme: "テーマ切替",
    actionToVert: "縦書き", actionToHoriz: "横書き",
    charSuffix: " 文字", untitled: "無題",
    welcomeSub: "方格文絡", welcomeStart: "書き始める", welcomeSkip: "スキップ",
    scFile: "ファイル", scEdit: "編集", scView: "表示", scNavHead: "ナビゲーション",
    scNewTab: "新しいタブ", scOpen: "ファイルを開く", scSave: "保存",
    scSaveAs: "別名で保存", scCloseTab: "タブを閉じる",
    scUndo: "元に戻す", scRedo: "やり直す", scSelectAll: "すべて選択",
    scCenter: "中央に戻す（アニメ付）", scTypewriter: "タイプライターモード",
    scZoomIn: "拡大", scZoomOut: "縮小", scThemeLayout: "テーマ / レイアウト切替",
    scViewMenu: "表示メニュー",
    scArrows: "カーソル移動", scHomeEnd: "行頭 / 行末",
    kbdLeftDrag: "左ドラッグ", scLeftDrag: "テキスト選択",
    kbdMidDrag: "中ドラッグ", scMidDrag: "キャンバス移動",
    kbdWheel: "スクロール", scWheel: "縦スクロール",
    kbdShiftWheel: "Shift スクロール", scShiftWheel: "横スクロール",
  },
  en: {
    menuFile: "File", menuEdit: "Edit", menuView: "View",
    actionNewTab: "New Tab", actionOpen: "Open…",
    actionSave: "Save", actionSaveAs: "Save As…", actionCloseTab: "Close Tab",
    actionUndo: "Undo", actionRedo: "Redo", actionSelectAll: "Select All",
    actionFocusCenter: "Recenter", actionTypewriter: "Typewriter Mode",
    actionZoomIn: "Zoom In", actionZoomOut: "Zoom Out",
    actionToggleTheme: "Toggle Theme",
    actionToVert: "Vertical Layout", actionToHoriz: "Horizontal Layout",
    charSuffix: " chars", untitled: "Untitled",
    welcomeSub: "Grid Writing", welcomeStart: "Start Writing", welcomeSkip: "Skip",
    scFile: "File", scEdit: "Edit", scView: "View", scNavHead: "Navigation & Mouse",
    scNewTab: "New Tab", scOpen: "Open File", scSave: "Save",
    scSaveAs: "Save As", scCloseTab: "Close Tab",
    scUndo: "Undo", scRedo: "Redo", scSelectAll: "Select All",
    scCenter: "Recenter (animated)", scTypewriter: "Typewriter Mode",
    scZoomIn: "Zoom In", scZoomOut: "Zoom Out", scThemeLayout: "Toggle Theme / Layout",
    scViewMenu: "View menu",
    scArrows: "Move cursor", scHomeEnd: "Line start / end",
    kbdLeftDrag: "Left drag", scLeftDrag: "Select text",
    kbdMidDrag: "Middle drag", scMidDrag: "Pan canvas",
    kbdWheel: "Scroll wheel", scWheel: "Vertical scroll",
    kbdShiftWheel: "Shift + Scroll", scShiftWheel: "Horizontal scroll",
  },
};

let currentLang: Lang = "zh";

function t(key: string): string {
  return i18n[currentLang][key] ?? key;
}

function applyLanguage(lang: Lang): void {
  currentLang = lang;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach(el => {
    const value = i18n[lang][el.dataset.i18n!];
    if (value === undefined) return;
    const firstText = Array.from(el.childNodes).find(n => n.nodeType === Node.TEXT_NODE);
    if (firstText) firstText.textContent = value;
    else el.textContent = value;
  });
}
import { Document } from "./document";
import { Renderer, DEFAULT_CONFIG } from "./renderer";
import { parseMarkdown, parseTxt } from "./formats";

// ── Tab management ─────────────────────────────────────────────────────

interface HistoryEntry {
  text: string;
  cursor: number;
}

interface Tab {
  id: number;
  title: string;
  filePath: string | null;
  doc: Document;
  viewState?: ReturnType<Renderer["getViewState"]>;
  dirty: boolean;
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  lastEditTime: number;
}

let nextTabId = 1;
const tabs: Tab[] = [];
let activeTabId = -1;

function createTab(title = "未命名", filePath: string | null = null, content = ""): Tab {
  const d = new Document();
  if (content) d.loadText(content);
  const tab: Tab = { id: nextTabId++, title, filePath, doc: d, dirty: false, undoStack: [], redoStack: [], lastEditTime: 0 };
  tabs.push(tab);
  return tab;
}

function getActiveTab(): Tab {
  return tabs.find(t => t.id === activeTabId)!;
}

function tabTitle(tab: Tab): string {
  return (tab.dirty ? "● " : "") + tab.title;
}

// ── Renderer & DOM ─────────────────────────────────────────────────────

const cfg = { ...DEFAULT_CONFIG };
const firstDoc = new Document();
const renderer = new Renderer(
  document.getElementById("grid-canvas") as HTMLCanvasElement,
  firstDoc,
  cfg
);

const imeInput = document.getElementById("ime-input") as HTMLTextAreaElement;
const charCountEl = document.getElementById("char-count")!;
const container = document.getElementById("editor-container")!;
const canvas = document.getElementById("grid-canvas") as HTMLCanvasElement;
const tabsEl = document.getElementById("tabs")!;

let rafPending = false;

function updateImePosition() {
  const { left, top, size } = renderer.getCursorRect();
  imeInput.style.left = left + "px";
  imeInput.style.top  = (top + size) + "px";
}

function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    if (typewriterMode) renderer.centerOnCursor();
    renderer.render();
    updateImePosition();
    const tab = getActiveTab();
    charCountEl.textContent = `${tab?.doc.length ?? 0}${t("charSuffix")}`;
  });
}

// ── Tab UI ─────────────────────────────────────────────────────────────

function renderTabs() {
  tabsEl.innerHTML = "";
  for (const tab of tabs) {
    const el = document.createElement("div");
    el.className = "tab" + (tab.id === activeTabId ? " active" : "");
    el.dataset.id = String(tab.id);

    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = tabTitle(tab);

    const close = document.createElement("span");
    close.className = "tab-close";
    close.textContent = "×";
    close.addEventListener("click", (e) => { e.stopPropagation(); closeTab(tab.id); });

    el.append(title, close);
    el.addEventListener("click", () => switchTab(tab.id));
    tabsEl.appendChild(el);
  }
}

function switchTab(id: number) {
  if (activeTabId === id) return;
  const cur = tabs.find(t => t.id === activeTabId);
  if (cur) cur.viewState = renderer.getViewState();
  activeTabId = id;
  const tab = tabs.find(t => t.id === id)!;
  renderer.setDocument(tab.doc, tab.viewState);
  renderTabs();
  scheduleRender();
  imeInput.focus();
}

function closeTab(id: number) {
  const idx = tabs.findIndex(t => t.id === id);
  if (idx === -1) return;
  tabs.splice(idx, 1);
  if (tabs.length === 0) {
    openNewTab();
    return;
  }
  if (activeTabId === id) {
    const next = tabs[Math.min(idx, tabs.length - 1)];
    switchTab(next.id);
  } else {
    renderTabs();
  }
}

function openNewTab(title?: string, filePath: string | null = null, content = "") {
  title = title ?? t("untitled");
  const tab = createTab(title, filePath, content);
  renderTabs();
  switchTab(tab.id);
}

function markActiveDirty() {
  const tab = getActiveTab();
  if (tab && !tab.dirty) { tab.dirty = true; renderTabs(); }
}

document.getElementById("btn-new-tab")!.addEventListener("click", () => openNewTab());

function resizeCanvas() {
  const rect = container.getBoundingClientRect();
  renderer.resize(rect.width, rect.height);
}

// ── Typewriter mode ────────────────────────────────────────────────────

let typewriterMode = false;

function setTypewriterMode(on: boolean) {
  typewriterMode = on;
  if (on) { renderer.centerOnCursor(); scheduleRender(); }
}

// ── Undo / Redo ────────────────────────────────────────────────────────

const HISTORY_DEBOUNCE = 600;

function snapshotBefore(force = false): void {
  const tab = getActiveTab();
  if (!tab) return;
  const now = Date.now();
  if (!force && now - tab.lastEditTime < HISTORY_DEBOUNCE) {
    tab.lastEditTime = now;
    return;
  }
  tab.lastEditTime = now;
  tab.undoStack.push({ text: tab.doc.toText(), cursor: renderer.getCursor() });
  if (tab.undoStack.length > 200) tab.undoStack.shift();
  tab.redoStack.length = 0;
}

function undo(): void {
  const tab = getActiveTab();
  if (!tab || tab.undoStack.length === 0) return;
  tab.redoStack.push({ text: tab.doc.toText(), cursor: renderer.getCursor() });
  const entry = tab.undoStack.pop()!;
  tab.doc.loadText(entry.text);
  renderer.markDirty();
  renderer.setCursor(Math.min(entry.cursor, tab.doc.length));
  tab.dirty = tab.undoStack.length > 0;
  renderTabs();
  scheduleRender();
}

function redo(): void {
  const tab = getActiveTab();
  if (!tab || tab.redoStack.length === 0) return;
  tab.undoStack.push({ text: tab.doc.toText(), cursor: renderer.getCursor() });
  const entry = tab.redoStack.pop()!;
  tab.doc.loadText(entry.text);
  renderer.markDirty();
  renderer.setCursor(Math.min(entry.cursor, tab.doc.length));
  tab.dirty = true;
  renderTabs();
  scheduleRender();
}

// ── Text editing helpers ───────────────────────────────────────────────

function activeDoc(): Document { return getActiveTab().doc; }

function deleteSelection(): number {
  const sel = renderer.getSelection();
  if (!sel) return -1;
  activeDoc().delete(sel.start, sel.end - sel.start);
  renderer.markDirty();
  renderer.setCursor(sel.start);
  markActiveDirty();
  return sel.start;
}

function insertText(text: string): void {
  const force = text === "\n" || Array.from(text).length !== 1;
  snapshotBefore(force);
  deleteSelection();
  activeDoc().insert(renderer.getCursor(), text);
  renderer.markDirty();
  renderer.setCursor(renderer.getCursor() + Array.from(text).length);
  markActiveDirty();
}

// ── IME / keyboard input ───────────────────────────────────────────────

imeInput.addEventListener("compositionend", (e) => {
  const text = (e as CompositionEvent).data;
  if (text) { insertText(text); scheduleRender(); }
  imeInput.value = "";
});

imeInput.addEventListener("input", (e) => {
  const ev = e as InputEvent;
  if (ev.isComposing) return;
  const text = imeInput.value;
  if (!text) return;
  insertText(text);
  imeInput.value = "";
  scheduleRender();
});

imeInput.addEventListener("keydown", (e) => {
  const cur = renderer.getCursor();
  const shift = e.shiftKey;
  const sel = renderer.getSelection();

  switch (e.key) {
    case "Backspace":
      snapshotBefore(true);
      if (sel) { deleteSelection(); }
      else if (cur > 0) { activeDoc().delete(cur - 1); renderer.markDirty(); renderer.setCursor(cur - 1); markActiveDirty(); }
      scheduleRender(); e.preventDefault(); break;

    case "Delete":
      snapshotBefore(true);
      if (sel) { deleteSelection(); }
      else if (cur < activeDoc().length) { activeDoc().delete(cur); renderer.markDirty(); markActiveDirty(); }
      scheduleRender(); e.preventDefault(); break;

    case "ArrowLeft":
      renderer.moveCursorLeft(shift); scheduleRender(); e.preventDefault(); break;

    case "ArrowRight":
      renderer.moveCursorRight(shift); scheduleRender(); e.preventDefault(); break;

    case "ArrowUp":
      renderer.moveCursorUp(shift); scheduleRender(); e.preventDefault(); break;

    case "ArrowDown":
      renderer.moveCursorDown(shift); scheduleRender(); e.preventDefault(); break;

    case "Home":
      renderer.moveCursorHome(shift); scheduleRender(); e.preventDefault(); break;

    case "End":
      renderer.moveCursorEnd(shift); scheduleRender(); e.preventDefault(); break;

    case "Enter":
      insertText("\n"); scheduleRender(); e.preventDefault(); break;

    case "a":
      if (e.ctrlKey) {
        renderer.setAnchor(0);
        renderer.setCursor(activeDoc().length, true);
        scheduleRender();
        e.preventDefault(); e.stopImmediatePropagation();
      }
      break;
  }
});

// ── Mouse ──────────────────────────────────────────────────────────────

let isDragging = false;
let isPanning = false;
let middleJustPressed = false;
let panStartX = 0, panStartY = 0;

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const idx = renderer.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (idx < 0) { imeInput.focus(); return; }
    if (e.shiftKey) renderer.setCursor(idx, true);
    else renderer.setAnchor(idx);
    isDragging = true;
    scheduleRender();
    imeInput.focus();
  } else if (e.button === 1) {
    isPanning = true;
    middleJustPressed = true;
    panStartX = e.clientX;
    panStartY = e.clientY;
    e.preventDefault();
  }
});

imeInput.addEventListener("paste", (e) => {
  if (middleJustPressed) { e.preventDefault(); middleJustPressed = false; }
});

window.addEventListener("mousemove", (e) => {
  if (isDragging) {
    const rect = canvas.getBoundingClientRect();
    const idx = renderer.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (idx >= 0) { renderer.setCursor(idx, true); scheduleRender(); }
  }
  if (isPanning) {
    renderer.scroll(panStartX - e.clientX, panStartY - e.clientY);
    panStartX = e.clientX;
    panStartY = e.clientY;
    scheduleRender();
  }
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 0) isDragging = false;
  if (e.button === 1) isPanning = false;
});

container.addEventListener("wheel", (e) => {
  if (e.shiftKey) renderer.scroll(e.deltaY, 0);
  else renderer.scroll(0, e.deltaY);
  scheduleRender();
  e.preventDefault();
}, { passive: false });

// ── File operations ────────────────────────────────────────────────────

async function openFile() {
  try {
    const result: { path: string; content: string } = await invoke("open_file_dialog");
    const ext = result.path.split(".").pop()?.toLowerCase() ?? "txt";
    const text = (ext === "md" || ext === "markdown") ? parseMarkdown(result.content) : parseTxt(result.content);
    const name = result.path.split("/").pop() ?? result.path;
    openNewTab(name, result.path, text);
  } catch (e) { console.error(e); }
}

async function saveCurrentTab() {
  const tab = getActiveTab();
  if (!tab) return;
  if (!tab.filePath) await saveAs(); else await saveFile(tab.filePath);
}

async function saveAs() {
  const tab = getActiveTab();
  if (!tab) return;
  try {
    const path: string = await invoke("save_file_dialog", { defaultName: tab.title + ".txt" });
    await saveFile(path);
    tab.filePath = path;
    tab.title = path.split("/").pop() ?? path;
    tab.dirty = false;
    renderTabs();
  } catch (e) { console.error(e); }
}

async function saveFile(path: string) {
  const tab = getActiveTab();
  if (!tab) return;
  try {
    await invoke("write_file", { path, content: tab.doc.toText() });
    tab.filePath = path;
    tab.dirty = false;
    renderTabs();
  } catch (e) { console.error(e); }
}

// ── Focus center ───────────────────────────────────────────────────────

function focusCenter() {
  renderer.focusCenter();
  requestAnimationFrame(animLoop);
}

function animLoop() {
  const still = renderer.tickAnimation();
  renderer.render();
  charCountEl.textContent = `${getActiveTab()?.doc.length ?? 0} 字`;
  if (still) requestAnimationFrame(animLoop);
}

// ── Theme ──────────────────────────────────────────────────────────────

const THEMES = {
  dark: {
    colorBg: "#1e1c18", colorGridEmpty: "#2e2b24", colorGrid: "#5a5040",
    colorText: "#e0d8c8",
    colorCursor: "#b89030", colorCursorBg: "rgba(190,148,30,0.14)",
    colorSelection: "rgba(190,148,30,0.22)",
  },
  light: {
    colorBg: "#f5f0e8", colorGridEmpty: "#d8cfc0", colorGrid: "#a09070",
    colorText: "#2a2a2a",
    colorCursor: "#b89030", colorCursorBg: "rgba(190,148,30,0.14)",
    colorSelection: "rgba(190,148,30,0.22)",
  },
};

let currentTheme: "dark" | "light" = "light";

function applyTheme(theme: "dark" | "light") {
  currentTheme = theme;
  document.documentElement.dataset.theme = theme === "light" ? "light" : "";
  renderer.updateConfig(THEMES[theme]);
  scheduleRender();
  requestAnimationFrame(drawWelcomeGrid);
}

// ── Layout mode ────────────────────────────────────────────────────────

function toggleLayout() {
  const next = renderer.getLayoutMode() === "horizontal" ? "vertical" : "horizontal";
  renderer.setLayoutMode(next);
  const span = document.querySelector('[data-action="toggle-layout"] [data-i18n]') as HTMLElement | null;
  if (span) {
    const key = next === "vertical" ? "actionToHoriz" : "actionToVert";
    span.dataset.i18n = key;
    span.textContent = t(key);
  }
  scheduleRender();
}

// ── Zoom ───────────────────────────────────────────────────────────────

const CELL_SIZES = [28, 32, 36, 40, 46, 52, 60];
let zoomIndex = 5;

function applyZoom(index: number) {
  zoomIndex = Math.max(0, Math.min(CELL_SIZES.length - 1, index));
  const cs = CELL_SIZES[zoomIndex];
  renderer.updateConfig({
    cellSize: cs,
    font: `${Math.round(cs * 0.62)}px 'Noto Serif CJK SC', 'Source Han Serif CN', serif`,
  });
  scheduleRender();
}

// ── Menu bar ───────────────────────────────────────────────────────────

document.querySelectorAll(".menu").forEach(menu => {
  menu.querySelector(".menu-label")!.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = menu.classList.contains("open");
    document.querySelectorAll(".menu").forEach(m => m.classList.remove("open"));
    if (!isOpen) menu.classList.add("open");
  });
});

document.addEventListener("click", (e) => {
  if (!(e.target as Element).closest(".menu"))
    document.querySelectorAll(".menu").forEach(m => m.classList.remove("open"));
});

document.querySelectorAll(".menu-action").forEach(el => {
  el.addEventListener("click", () => {
    document.querySelectorAll(".menu").forEach(m => m.classList.remove("open"));
    const action = (el as HTMLElement).dataset.action;
    switch (action) {
      case "new-tab":     openNewTab(); break;
      case "open":        openFile(); break;
      case "save":        saveCurrentTab(); break;
      case "save-as":     saveAs(); break;
      case "close-tab":   closeTab(activeTabId); break;
      case "undo":   undo(); break;
      case "redo":   redo(); break;
      case "select-all":
        renderer.setAnchor(0);
        renderer.setCursor(activeDoc().length, true);
        scheduleRender();
        break;
      case "focus-center": focusCenter(); break;
      case "typewriter":   setTypewriterMode(!typewriterMode); break;
      case "zoom-in":      applyZoom(zoomIndex + 1); break;
      case "zoom-out":     applyZoom(zoomIndex - 1); break;
      case "toggle-theme":   applyTheme(currentTheme === "dark" ? "light" : "dark"); break;
      case "toggle-layout":  toggleLayout(); break;
      case "lang-zh":        applyLanguage("zh"); break;
      case "lang-ja":        applyLanguage("ja"); break;
      case "lang-en":        applyLanguage("en"); break;
    }
    imeInput.focus();
  });
});

// ── Keyboard shortcuts ─────────────────────────────────────────────────

imeInput.addEventListener("keydown", (e) => {
  if (!e.ctrlKey) return;
  switch (e.key) {
    case "=": case "+": applyZoom(zoomIndex + 1); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "-":           applyZoom(zoomIndex - 1); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "l": case "L": focusCenter(); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "t": case "T": setTypewriterMode(!typewriterMode); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "z": case "Z":
      if (e.shiftKey) redo(); else undo();
      e.preventDefault(); e.stopImmediatePropagation(); break;
    case "y": case "Y": redo(); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "n": case "N": openNewTab(); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "o": case "O": openFile(); e.preventDefault(); e.stopImmediatePropagation(); break;
    case "s": case "S":
      if (e.shiftKey) saveAs(); else saveCurrentTab();
      e.preventDefault(); e.stopImmediatePropagation();
      break;
    case "w": case "W": closeTab(activeTabId); e.preventDefault(); e.stopImmediatePropagation(); break;
  }
}, true);

imeInput.addEventListener("blur", () => {
  requestAnimationFrame(() => imeInput.focus());
});

// ── Welcome screen ─────────────────────────────────────────────────────

const welcomeEl = document.getElementById("welcome")!;
const scrollHintEl = document.getElementById("welcome-scroll-hint")!;
const welcomeBodyGridEl = document.getElementById("welcome-body-grid")!;

function drawWelcomeGrid(): void {
  const bgCanvas = document.getElementById("welcome-bg-canvas") as HTMLCanvasElement | null;
  if (!bgCanvas) return;
  const w = welcomeEl.offsetWidth;
  const h = welcomeEl.offsetHeight;
  if (w === 0 || h === 0) return;

  bgCanvas.width  = w;
  bgCanvas.height = h;
  const ctx = bgCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const cs = 78;
  const welRect = welcomeEl.getBoundingClientRect();
  const tgRect  = document.getElementById("welcome-title-grid")!.getBoundingClientRect();
  const tgLeft  = tgRect.left - welRect.left;
  const tgTop   = tgRect.top  - welRect.top;
  const cx = tgLeft + tgRect.width  / 2;
  const cy = tgTop  + tgRect.height / 2;

  const xOff = ((tgLeft % cs) + cs) % cs;
  const yOff = ((tgTop  % cs) + cs) % cs;

  const color = getComputedStyle(document.documentElement)
    .getPropertyValue("--welcome-cell-border").trim() || "#3a3530";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;

  for (let x = xOff; x <= w; x += cs) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke();
  }
  for (let y = yOff; y <= h; y += cs) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke();
  }

  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  grad.addColorStop(0,                        "rgba(0,0,0,0.9)");
  grad.addColorStop(Math.min(1, 210 / maxR),  "rgba(0,0,0,0.7)");
  grad.addColorStop(Math.min(1, 430 / maxR),  "rgba(0,0,0,0.22)");
  grad.addColorStop(Math.min(1, 650 / maxR),  "rgba(0,0,0,0.04)");
  grad.addColorStop(1,                        "rgba(0,0,0,0)");

  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

function dismissWelcome() {
  if (!welcomeEl.classList.contains("hidden")) {
    welcomeEl.classList.add("hidden");
    imeInput.focus();
  }
}

let bodyRevealed = false;
function revealWelcomeBody() {
  if (bodyRevealed) return;
  bodyRevealed = true;

  const bgCanvas = document.getElementById("welcome-bg-canvas") as HTMLCanvasElement | null;
  if (bgCanvas) bgCanvas.style.opacity = "0";

  welcomeBodyGridEl.classList.add("visible");
  scrollHintEl.classList.add("hidden");

  welcomeBodyGridEl.addEventListener("transitionend", (e) => {
    if ((e as TransitionEvent).propertyName !== "grid-template-rows") return;
    drawWelcomeGrid();
    if (bgCanvas) bgCanvas.style.opacity = "1";
  }, { once: true });
}

document.getElementById("btn-start-writing")!.addEventListener("click", dismissWelcome);
document.getElementById("btn-skip-welcome")!.addEventListener("click", dismissWelcome);
welcomeEl.addEventListener("wheel", revealWelcomeBody, { passive: true });

imeInput.addEventListener("keydown", (e) => {
  if (e.key === "Control" || e.key === "Shift" || e.key === "Alt" || e.key === "Meta") return;
  dismissWelcome();
}, { once: true, capture: false });

// ── Window controls ────────────────────────────────────────────────────

const appWindow = getCurrentWindow();
document.getElementById("btn-minimize")!.addEventListener("click", () => appWindow.minimize());
document.getElementById("btn-maximize")!.addEventListener("click", () => appWindow.toggleMaximize());
document.getElementById("btn-close")!.addEventListener("click", () => appWindow.close());

// ── Init ───────────────────────────────────────────────────────────────

window.addEventListener("resize", () => { resizeCanvas(); renderer.centerOnCursor(); scheduleRender(); drawWelcomeGrid(); });

resizeCanvas();
applyTheme("light");
requestAnimationFrame(() => requestAnimationFrame(drawWelcomeGrid));

const firstTab = createTab(t("untitled"));
firstTab.doc = firstDoc;
tabs[0] = firstTab;
activeTabId = firstTab.id;
renderTabs();
renderer.centerOnCursor();
imeInput.focus();
scheduleRender();
