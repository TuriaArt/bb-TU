// @vitest-environment jsdom
import JSZip from "jszip";
import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import {
  buildSiblingPath,
  buildSpreadsheetBytes,
  columnIndexToLabel,
  extractOdtHtml,
  extractRtfHtml,
  htmlToDocxBytes,
  htmlToMarkdown,
  htmlToPlainText,
  parseSpreadsheetBytes,
  sheetToCsv,
  sheetToReadableText,
} from "./office-converters.js";

describe("office-converters", () => {
  it("round-trips rich HTML (Cyrillic, headings, lists, tables) through DOCX and mammoth", async () => {
    const html =
      "<h1>Отчёт за квартал</h1>" +
      "<p>Это <strong>жирный</strong> и <em>курсивный</em> текст.</p>" +
      "<ul><li>Пункт первый</li><li>Пункт второй</li></ul>" +
      "<table><tr><th>Имя</th><th>Сумма</th></tr><tr><td>Анна</td><td>1200</td></tr></table>";

    const bytes = await htmlToDocxBytes(html);
    expect(bytes.byteLength).toBeGreaterThan(500);

    const extracted = await mammoth.extractRawText({
      buffer: Buffer.from(bytes),
    });
    expect(extracted.value).toContain("Отчёт за квартал");
    expect(extracted.value).toContain("жирный");
    expect(extracted.value).toContain("Пункт первый");
    expect(extracted.value).toContain("Анна");
    expect(extracted.value).toContain("1200");
  });

  it("round-trips multi-sheet spreadsheets through XLSX and exports CSV", () => {
    const sheets = [
      {
        name: "Продажи",
        rows: [
          ["Товар", "Цена, руб"],
          ["Кофе", "350"],
          ['Чай "Зелёный"', "280"],
        ],
      },
      {
        name: "Итоги",
        rows: [["Всего", "630"]],
      },
    ];

    const bytes = buildSpreadsheetBytes(sheets);
    const parsed = parseSpreadsheetBytes(bytes);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.name).toBe("Продажи");
    expect(parsed[0]?.rows[1]).toEqual(["Кофе", "350"]);
    expect(parsed[1]?.rows[0]).toEqual(["Всего", "630"]);

    const csv = sheetToCsv(sheets[0]!.rows);
    expect(csv).toContain('"Цена, руб"');
    expect(csv).toContain('"Чай ""Зелёный"""');

    const speech = sheetToReadableText("Продажи", sheets[0]!.rows);
    expect(speech).toContain("Лист Продажи.");
    expect(speech).toContain("Кофе, 350");
  });

  it("decodes RTF with Cyrillic Unicode escapes and Windows-1251 hex escapes", () => {
    const rtf =
      "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\u1055?\\u1088?\\u1080?\\u1074?\\u1077?\\u1090?\\par \\'cc\\'e8\\'f0}";
    const html = extractRtfHtml(new TextEncoder().encode(rtf));
    expect(html).toBe("<p>Привет</p><p>Мир</p>");
  });

  it("respects \\ansicpg1252 and \\ucN fallback skipping without duplicating Cyrillic", () => {
    const rtfCyrillicWithHexFallback =
      "{\\rtf1\\ansi\\ansicpg1251\\uc1 \\u1055\\'cf\\u1088\\'f0\\u1080\\'e8\\u1074\\'e2\\u1077\\'e5\\u1090\\'f2}";
    expect(
      extractRtfHtml(new TextEncoder().encode(rtfCyrillicWithHexFallback)),
    ).toBe("<p>Привет</p>");

    const rtfWin1252 =
      "{\\rtf1\\ansi\\ansicpg1252\\uc2 Caf\\'e9 \\'80100 \\u8212\\'97\\'97 done}";
    expect(extractRtfHtml(new TextEncoder().encode(rtfWin1252))).toBe(
      "<p>Café €100 — done</p>",
    );
  });

  it("throws a clear error when ODT content.xml is malformed XML", async () => {
    const zip = new JSZip();
    zip.file("content.xml", "<office:document-content><unclosed>");
    const bytes = await zip.generateAsync({ type: "uint8array" });
    await expect(extractOdtHtml(bytes)).rejects.toThrow(
      /malformed content\.xml/u,
    );
  });

  it("extracts headings, paragraphs, and lists from ODT content.xml", async () => {
    const zip = new JSZip();
    zip.file(
      "content.xml",
      `<?xml version="1.0" encoding="UTF-8"?>
      <office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
        <office:body>
          <office:text>
            <text:h text:outline-level="2">Заголовок ODT</text:h>
            <text:p>Обычный абзац.</text:p>
            <text:list>
              <text:list-item><text:p>Элемент списка</text:p></text:list-item>
            </text:list>
          </office:text>
        </office:body>
      </office:document-content>`,
    );
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const html = await extractOdtHtml(bytes);
    expect(html).toBe(
      "<h2>Заголовок ODT</h2><p>Обычный абзац.</p><ul><li>Элемент списка</li></ul>",
    );
  });

  it("converts HTML to clean Markdown and plain text, and computes sibling paths", () => {
    const html = "<h2>План</h2><p>Сделать <strong>релиз</strong>.</p>";
    expect(htmlToMarkdown(html)).toBe("## План\n\nСделать **релиз**.\n");
    expect(htmlToPlainText(html)).toBe("План\n\nСделать релиз.");
    expect(buildSiblingPath("docs/report.docx", "", "md")).toBe(
      "docs/report.md",
    );
    expect(buildSiblingPath("docs/report.docx", ".edited", "docx")).toBe(
      "docs/report.edited.docx",
    );
    expect(columnIndexToLabel(0)).toBe("A");
    expect(columnIndexToLabel(26)).toBe("AA");
  });
});
