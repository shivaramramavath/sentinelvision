/**
 * export-paper-tables.mjs — Phase 60
 *
 * Generates docs/paper-tables.json from two sources:
 *   1. docs/TESTING.md   — the Results log table (Phases 01–60)
 *   2. docs/RESULTS.md   — the evaluation metric tables (Phases 58-59)
 *
 * Rules (00-GLOBAL-RULES.md §8 and Phase 60 spec):
 *   - Only measured, recorded values are written.
 *   - Cells containing "BLOCKED", "TBD", or "[TBD]" are preserved verbatim
 *     with { value: "BLOCKED" } so the reader can see what is missing.
 *   - No number is typed by hand; every value comes from the source files.
 *
 * Usage:
 *   node scripts/export-paper-tables.mjs
 *   # writes docs/paper-tables.json
 *
 * OOP design
 *   Interface : ITableParser — parse(src: string): ParsedTable[]
 *   Abstract base : BaseTableParser — shared Markdown-table line extraction (Template Method)
 *   Concrete : TestingMdParser, ResultsMdParser (Strategy pattern)
 *   PaperTableExporter composes one or more parsers (SRP; Exporter does not parse).
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, basename, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const docsDir = resolve(__dirname, '../docs');

// ─── Abstract base (Template Method) ─────────────────────────────────────────

class BaseTableParser {
  /** sourcePath must be set by subclasses */
  get sourcePath() {
    throw new Error('sourcePath not implemented');
  }

  /**
   * @param {string} src
   * @returns {Array<{title: string, headers: string[], rows: Array<Record<string, {raw: string, value: string|number, blocked: boolean}>>}>}
   */
  parse(src) {
    throw new Error('parse() not implemented');
  }

  /**
   * Shared utility — extract one Markdown pipe-table from a text block.
   * @param {string} title
   * @param {string} block
   * @returns {{title: string, headers: string[], rows: object[]} | null}
   */
  parseMarkdownTable(title, block) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('|'));
    if (lines.length < 3) return null;

    /** @param {string} line */
    const splitCells = (line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());

    const headers = splitCells(lines[0]);
    const dataLines = lines.slice(2); // skip separator

    const rows = dataLines.map((line) => {
      const cells = splitCells(line);
      const row = {};
      headers.forEach((h, i) => {
        const raw = cells[i] ?? '';
        const blocked =
          raw === '' ||
          raw === 'BLOCKED' ||
          raw === 'TBD' ||
          raw === '[TBD]' ||
          raw.startsWith('BLOCKED');
        const numeric = parseFloat(raw);
        row[h] = {
          raw,
          value: blocked ? 'BLOCKED' : Number.isNaN(numeric) ? raw : numeric,
          blocked,
        };
      });
      return row;
    });

    return { title, headers, rows };
  }
}

// ─── Concrete parsers (Strategy) ─────────────────────────────────────────────

/** Extracts the "Results log" table from TESTING.md. */
class TestingMdParser extends BaseTableParser {
  get sourcePath() {
    return resolve(docsDir, 'TESTING.md');
  }

  parse(src) {
    const match = src.match(/## Results log\s*\n([\s\S]*?)(?=\n##|\n---)/);
    if (!match) return [];
    const table = this.parseMarkdownTable(
      'Phase test results (TESTING.md § Results log)',
      match[1],
    );
    return table ? [table] : [];
  }
}

/** Extracts every Markdown table from RESULTS.md. */
class ResultsMdParser extends BaseTableParser {
  get sourcePath() {
    return resolve(docsDir, 'RESULTS.md');
  }

  parse(src) {
    const sections = src.split(/\n(?=#{2,3} )/);
    const tables = [];
    for (const section of sections) {
      const titleMatch = section.match(/^#{2,3} (.+)/);
      if (!titleMatch) continue;
      const title = titleMatch[1].trim();
      const table = this.parseMarkdownTable(`RESULTS.md — ${title}`, section);
      if (table) tables.push(table);
    }
    return tables;
  }
}

// ─── Exporter (Composition of parsers, SRP) ───────────────────────────────────

class PaperTableExporter {
  /** @param {string} outputPath */
  constructor(outputPath) {
    this.outputPath = outputPath;
    // Composed, not inherited.
    this.parsers = [new TestingMdParser(), new ResultsMdParser()];
  }

  run() {
    const allTables = [];
    const sourceFiles = [];

    for (const parser of this.parsers) {
      if (!existsSync(parser.sourcePath)) {
        console.warn(`  SKIP — ${parser.sourcePath} not found`);
        continue;
      }
      const src = readFileSync(parser.sourcePath, 'utf-8');
      const tables = parser.parse(src);
      allTables.push(...tables);
      sourceFiles.push(parser.sourcePath);
      console.log(`  Parsed ${tables.length} table(s) from ${basename(parser.sourcePath)}`);
    }

    let blocked = 0;
    let measured = 0;
    for (const table of allTables) {
      for (const row of table.rows) {
        for (const cell of Object.values(row)) {
          if (cell.blocked) blocked++;
          else measured++;
        }
      }
    }

    const output = {
      generatedAt: new Date().toISOString(),
      sourceFiles,
      tables: allTables,
      blockedCount: blocked,
      measuredCount: measured,
    };

    writeFileSync(this.outputPath, JSON.stringify(output, null, 2), 'utf-8');
    console.log(`\n  Tables          : ${allTables.length}`);
    console.log(`  Measured cells  : ${measured}`);
    console.log(`  BLOCKED cells   : ${blocked}`);
    console.log(`  Output          : ${this.outputPath}`);

    if (blocked > 0) {
      console.warn(
        `\n  WARNING: ${blocked} cell(s) are BLOCKED. ` +
          `Fill them when datasets and trained weights are available (Phase 10 gate).`,
      );
    }
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const outputPath = resolve(docsDir, 'paper-tables.json');
console.log('\n=== SentinelVision — Export paper tables ===\n');
new PaperTableExporter(outputPath).run();
