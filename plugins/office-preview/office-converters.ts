import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type FileChild,
} from "docx";
import JSZip from "jszip";
import * as XLSX from "xlsx";

export interface SpreadsheetSheet {
  name: string;
  rows: string[][];
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function getFileExtension(filePath: string): string {
  const clean = filePath.split(/[?#]/, 1)[0] ?? filePath;
  const dot = clean.lastIndexOf(".");
  if (dot < 0) return "";
  return clean.slice(dot + 1).toLowerCase();
}

export function buildSiblingPath(
  filePath: string,
  suffix: string,
  newExt?: string,
): string {
  const slash = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  const dot = filePath.lastIndexOf(".");
  const hasExt = dot > slash;
  const stem = hasExt ? filePath.slice(0, dot) : filePath;
  const ext = newExt ?? (hasExt ? filePath.slice(dot + 1) : "");
  return ext ? `${stem}${suffix}.${ext}` : `${stem}${suffix}`;
}

export function columnIndexToLabel(index: number): string {
  let n = index + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

export function parseSpreadsheetBytes(bytes: Uint8Array): SpreadsheetSheet[] {
  const workbook = XLSX.read(bytes, { type: "array" });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    if (!sheet) return { name, rows: [] };
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
    });
    const maxCols = rawRows.reduce(
      (max, row) => Math.max(max, Array.isArray(row) ? row.length : 0),
      0,
    );
    const rows = rawRows.map((row) => {
      const cells = Array.isArray(row) ? row : [];
      const normalized: string[] = [];
      for (let c = 0; c < maxCols; c++) {
        const val = cells[c];
        normalized.push(val === null || val === undefined ? "" : String(val));
      }
      return normalized;
    });
    return { name, rows };
  });
}

export function buildSpreadsheetBytes(sheets: SpreadsheetSheet[]): Uint8Array {
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const worksheet = XLSX.utils.aoa_to_sheet(sheet.rows);
    const safeName = (sheet.name || "Sheet1").slice(0, 31);
    XLSX.utils.book_append_sheet(workbook, worksheet, safeName);
  }
  const output = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  return new Uint8Array(output as ArrayBuffer);
}

export function sheetToCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          if (/[",\n\r]/.test(cell)) {
            return `"${cell.replace(/"/g, '""')}"`;
          }
          return cell;
        })
        .join(","),
    )
    .join("\n");
}

export function sheetToReadableText(name: string, rows: string[][]): string {
  const lines: string[] = [];
  if (name.trim()) lines.push(`Лист ${name}.`);
  const limit = Math.min(rows.length, 200);
  for (let i = 0; i < limit; i++) {
    const row = rows[i];
    if (!row) continue;
    const nonEmpty = row.map((c) => c.trim()).filter(Boolean);
    if (nonEmpty.length > 0) {
      lines.push(nonEmpty.join(", "));
    }
  }
  return lines.join("\n");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodeWindows1251Byte(code: number): string {
  if (code < 0x80) return String.fromCharCode(code);
  if (code >= 0xc0 && code <= 0xff) {
    return String.fromCharCode(0x0410 + (code - 0xc0));
  }
  if (code === 0xa8) return "Ё";
  if (code === 0xb8) return "ё";
  if (code === 0xab) return "«";
  if (code === 0xbb) return "»";
  if (code === 0x96) return "–";
  if (code === 0x97) return "—";
  if (code === 0xb9) return "№";
  return String.fromCharCode(code);
}

const WIN1252_HIGH_MAP: Record<number, string> = {
  0x80: "€",
  0x82: "‚",
  0x83: "ƒ",
  0x84: "„",
  0x85: "…",
  0x86: "†",
  0x87: "‡",
  0x88: "ˆ",
  0x89: "‰",
  0x8a: "Š",
  0x8b: "‹",
  0x8c: "Œ",
  0x8e: "Ž",
  0x91: "‘",
  0x92: "’",
  0x93: "“",
  0x94: "”",
  0x95: "•",
  0x96: "–",
  0x97: "—",
  0x98: "˜",
  0x99: "™",
  0x9a: "š",
  0x9b: "›",
  0x9c: "œ",
  0x9e: "ž",
  0x9f: "Ÿ",
};

function decodeWindows1252Byte(code: number): string {
  if (code < 0x80) return String.fromCharCode(code);
  if (code >= 0x80 && code <= 0x9f) {
    return WIN1252_HIGH_MAP[code] ?? String.fromCharCode(code);
  }
  return String.fromCharCode(code);
}

function decodeRtfHexByte(code: number, codePage: number): string {
  if (codePage === 1252) return decodeWindows1252Byte(code);
  return decodeWindows1251Byte(code);
}

export function extractRtfHtml(bytes: Uint8Array): string {
  const raw = new TextDecoder("latin1").decode(bytes);
  let output = "";
  let skipDepth = 0;
  let depth = 0;
  let codePage = 1251;
  let ucCount = 1;
  const ucStack: number[] = [];
  const skipDestinations = new Set([
    "fonttbl",
    "colortbl",
    "stylesheet",
    "info",
    "pict",
    "object",
    "header",
    "footer",
    "listtable",
    "listoverridetable",
  ]);
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (ch === "{") {
      depth++;
      ucStack.push(ucCount);
      if (skipDepth > 0) continue;
      const ahead = raw.slice(i + 1, i + 32);
      const match = /^\\\*?\\?([a-z]+)/i.exec(ahead);
      if (match && skipDestinations.has(match[1]!.toLowerCase())) {
        skipDepth = depth;
      } else if (ahead.startsWith("\\*\\")) {
        skipDepth = depth;
      }
      continue;
    }
    if (ch === "}") {
      if (skipDepth === depth) skipDepth = 0;
      depth = Math.max(0, depth - 1);
      ucCount = ucStack.pop() ?? 1;
      continue;
    }
    if (skipDepth > 0) continue;
    if (ch === "\r" || ch === "\n") continue;
    if (ch === "\\") {
      const next = raw[i + 1];
      if (!next) break;
      if (next === "\\" || next === "{" || next === "}") {
        output += next;
        i++;
        continue;
      }
      if (next === "~") {
        output += " ";
        i++;
        continue;
      }
      if (next === "'" && i + 3 < raw.length) {
        const hex = raw.slice(i + 2, i + 4);
        const code = Number.parseInt(hex, 16);
        if (!Number.isNaN(code)) output += decodeRtfHexByte(code, codePage);
        i += 3;
        continue;
      }
      const ctrl = /^([a-z]+)(-?\d+)? ?/i.exec(raw.slice(i + 1));
      if (ctrl) {
        const word = ctrl[1]!.toLowerCase();
        const arg = ctrl[2];
        i += ctrl[0].length;
        if (word === "ansicpg" && arg !== undefined) {
          const parsed = Number.parseInt(arg, 10);
          if (!Number.isNaN(parsed)) codePage = parsed;
        } else if (word === "uc" && arg !== undefined) {
          const parsed = Number.parseInt(arg, 10);
          if (!Number.isNaN(parsed) && parsed >= 0) ucCount = parsed;
        } else if (word === "par" || word === "line") {
          output += "\n";
        } else if (word === "tab") {
          output += "\t";
        } else if (word === "u" && arg !== undefined) {
          let codePoint = Number.parseInt(arg, 10);
          if (codePoint < 0) codePoint += 65536;
          output += String.fromCharCode(codePoint);
          let skipped = 0;
          while (skipped < ucCount && i + 1 < raw.length) {
            const peek = raw[i + 1]!;
            if (peek === "\r" || peek === "\n") {
              i++;
              continue;
            }
            if (peek === "{" || peek === "}") break;
            if (peek === "\\" && raw[i + 2] === "'" && i + 4 < raw.length) {
              i += 4;
              skipped++;
              continue;
            }
            if (
              peek === "\\" &&
              (raw[i + 2] === "\\" || raw[i + 2] === "{" || raw[i + 2] === "}")
            ) {
              i += 2;
              skipped++;
              continue;
            }
            i++;
            skipped++;
          }
        }
        continue;
      }
      continue;
    }
    output += ch;
  }
  const paragraphs = output
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return "<p></p>";
  return paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
}

export async function extractOdtHtml(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const contentFile = zip.file("content.xml");
  if (!contentFile) {
    throw new Error("Invalid ODT file: missing content.xml");
  }
  const xml = await contentFile.async("string");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("Invalid ODT file: malformed content.xml");
  }
  const blocks: string[] = [];
  const walk = (node: Element) => {
    const local = node.localName;
    if (local === "h") {
      const level = Math.min(
        6,
        Math.max(1, Number(node.getAttribute("text:outline-level") ?? "1") || 1),
      );
      const text = (node.textContent ?? "").trim();
      if (text) blocks.push(`<h${level}>${escapeHtml(text)}</h${level}>`);
      return;
    }
    if (local === "p") {
      const text = (node.textContent ?? "").trim();
      if (text) blocks.push(`<p>${escapeHtml(text)}</p>`);
      return;
    }
    if (local === "list") {
      const items: string[] = [];
      for (const child of Array.from(node.children)) {
        if (child.localName === "list-item") {
          const text = (child.textContent ?? "").trim();
          if (text) items.push(`<li>${escapeHtml(text)}</li>`);
        }
      }
      if (items.length > 0) blocks.push(`<ul>${items.join("")}</ul>`);
      return;
    }
    for (const child of Array.from(node.children)) {
      walk(child);
    }
  };
  const body = doc.documentElement;
  if (body) walk(body);
  return blocks.length > 0 ? blocks.join("") : "<p></p>";
}

interface InlineFormat {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  underline?: boolean;
  code?: boolean;
}

function collectRuns(node: Node, fmt: InlineFormat): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    if (!text) return [];
    return [
      new TextRun({
        text,
        bold: fmt.bold,
        italics: fmt.italics,
        strike: fmt.strike,
        underline: fmt.underline ? {} : undefined,
        font: fmt.code ? "Courier New" : undefined,
      }),
    ];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === "br") {
    return [new TextRun({ break: 1 })];
  }
  const nextFmt: InlineFormat = { ...fmt };
  if (tag === "strong" || tag === "b") nextFmt.bold = true;
  if (tag === "em" || tag === "i") nextFmt.italics = true;
  if (tag === "s" || tag === "del" || tag === "strike") nextFmt.strike = true;
  if (tag === "u") nextFmt.underline = true;
  if (tag === "code") nextFmt.code = true;
  const runs: TextRun[] = [];
  for (const child of Array.from(el.childNodes)) {
    runs.push(...collectRuns(child, nextFmt));
  }
  return runs;
}

const HEADING_MAP: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
  h4: HeadingLevel.HEADING_4,
  h5: HeadingLevel.HEADING_5,
  h6: HeadingLevel.HEADING_6,
};

function elementToDocxChildren(el: Element): FileChild[] {
  const tag = el.tagName.toLowerCase();
  const heading = HEADING_MAP[tag];
  if (heading !== undefined) {
    return [
      new Paragraph({
        heading,
        children: collectRuns(el, {}),
      }),
    ];
  }
  if (tag === "p") {
    return [new Paragraph({ children: collectRuns(el, {}) })];
  }
  if (tag === "pre") {
    const lines = (el.textContent ?? "").split("\n");
    return lines.map(
      (line) =>
        new Paragraph({
          children: [new TextRun({ text: line, font: "Courier New" })],
        }),
    );
  }
  if (tag === "blockquote") {
    const inner: FileChild[] = [];
    for (const child of Array.from(el.children)) {
      const runs = collectRuns(child, { italics: true });
      inner.push(
        new Paragraph({
          indent: { left: 720 },
          children: runs,
        }),
      );
    }
    return inner.length > 0
      ? inner
      : [
          new Paragraph({
            indent: { left: 720 },
            children: collectRuns(el, { italics: true }),
          }),
        ];
  }
  if (tag === "ul" || tag === "ol") {
    const ordered = tag === "ol";
    const items: FileChild[] = [];
    let index = 1;
    for (const child of Array.from(el.children)) {
      if (child.tagName.toLowerCase() !== "li") continue;
      const runs = collectRuns(child, {});
      if (ordered) {
        items.push(
          new Paragraph({
            indent: { left: 360 },
            children: [new TextRun({ text: `${index}. ` }), ...runs],
          }),
        );
        index++;
      } else {
        items.push(
          new Paragraph({
            bullet: { level: 0 },
            children: runs,
          }),
        );
      }
    }
    return items;
  }
  if (tag === "table") {
    const rows: TableRow[] = [];
    for (const tr of Array.from(el.querySelectorAll("tr"))) {
      const cells: TableCell[] = [];
      for (const cell of Array.from(tr.children)) {
        const cellTag = cell.tagName.toLowerCase();
        if (cellTag !== "td" && cellTag !== "th") continue;
        cells.push(
          new TableCell({
            children: [
              new Paragraph({
                children: collectRuns(cell, { bold: cellTag === "th" }),
              }),
            ],
          }),
        );
      }
      if (cells.length > 0) {
        rows.push(new TableRow({ children: cells }));
      }
    }
    if (rows.length > 0) {
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
            bottom: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
            left: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
            right: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
            insideHorizontal: {
              style: BorderStyle.SINGLE,
              size: 1,
              color: "DDDDDD",
            },
            insideVertical: {
              style: BorderStyle.SINGLE,
              size: 1,
              color: "DDDDDD",
            },
          },
          rows,
        }),
      ];
    }
    return [];
  }
  const nested: FileChild[] = [];
  for (const child of Array.from(el.children)) {
    nested.push(...elementToDocxChildren(child));
  }
  if (nested.length > 0) return nested;
  const text = (el.textContent ?? "").trim();
  return text ? [new Paragraph({ children: [new TextRun(text)] })] : [];
}

export async function htmlToDocxBytes(html: string): Promise<Uint8Array> {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const children: FileChild[] = [];
  for (const child of Array.from(parsed.body.children)) {
    children.push(...elementToDocxChildren(child));
  }
  if (children.length === 0) {
    children.push(new Paragraph({ children: [new TextRun("")] }));
  }
  const document = new Document({
    sections: [{ children }],
  });
  return base64ToUint8Array(await Packer.toBase64String(document));
}

export function htmlToPlainText(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const lines: string[] = [];
  for (const child of Array.from(parsed.body.children)) {
    const text = (child.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text) lines.push(text);
  }
  return lines.join("\n\n");
}

function inlineNodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === "br") return "  \n";
  const inner = Array.from(el.childNodes).map(inlineNodeToMarkdown).join("");
  if (tag === "strong" || tag === "b") return `**${inner}**`;
  if (tag === "em" || tag === "i") return `*${inner}*`;
  if (tag === "s" || tag === "del" || tag === "strike") return `~~${inner}~~`;
  if (tag === "code") return `\`${inner}\``;
  return inner;
}

export function htmlToMarkdown(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];
  for (const el of Array.from(parsed.body.children)) {
    const tag = el.tagName.toLowerCase();
    const hMatch = /^h([1-6])$/.exec(tag);
    if (hMatch) {
      const level = Number(hMatch[1]);
      blocks.push(`${"#".repeat(level)} ${inlineNodeToMarkdown(el).trim()}`);
      continue;
    }
    if (tag === "p") {
      const text = inlineNodeToMarkdown(el).trim();
      if (text) blocks.push(text);
      continue;
    }
    if (tag === "blockquote") {
      const text = (el.textContent ?? "").trim();
      if (text) {
        blocks.push(
          text
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n"),
        );
      }
      continue;
    }
    if (tag === "pre") {
      blocks.push(`\`\`\`\n${el.textContent ?? ""}\n\`\`\``);
      continue;
    }
    if (tag === "ul" || tag === "ol") {
      const ordered = tag === "ol";
      const lines: string[] = [];
      let idx = 1;
      for (const li of Array.from(el.children)) {
        if (li.tagName.toLowerCase() !== "li") continue;
        lines.push(
          `${ordered ? `${idx++}.` : "-"} ${inlineNodeToMarkdown(li).trim()}`,
        );
      }
      if (lines.length > 0) blocks.push(lines.join("\n"));
      continue;
    }
    if (tag === "table") {
      const rows = Array.from(el.querySelectorAll("tr")).map((tr) =>
        Array.from(tr.children).map((cell) =>
          (cell.textContent ?? "").replace(/\s+/g, " ").trim(),
        ),
      );
      if (rows.length > 0) {
        const header = rows[0]!;
        const sep = header.map(() => "---");
        const mdRows = [
          `| ${header.join(" | ")} |`,
          `| ${sep.join(" | ")} |`,
          ...rows.slice(1).map((r) => `| ${r.join(" | ")} |`),
        ];
        blocks.push(mdRows.join("\n"));
      }
      continue;
    }
    const fallback = (el.textContent ?? "").trim();
    if (fallback) blocks.push(fallback);
  }
  return `${blocks.join("\n\n")}\n`;
}
