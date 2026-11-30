/**
 * export-paper-tables.ts — Phase 60
 *
 * Generates docs/paper-tables.json from two sources:
 *   1. docs/TESTING.md   — the Results log table (Phases 01–60)
 *   2. docs/RESULTS.md   — the evaluation metric tables (Phases 58-59)
 *
 * Rules (from 00-GLOBAL-RULES.md §8 and Phase 60 spec):
 *   - Only measured, recorded values are written.
 *   - Cells containing "BLOCKED", "TBD", or "[TBD]" are preserved verbatim
 *     with { value: "BLOCKED" } so the reader can see what is missing.
 *   - No number is typed by hand; every value comes from the source files.
 *
 * Usage:
 *   npx ts-node tsconfig.scripts.json scripts/export-paper-tables.ts
 *   # writes docs/paper-tables.json
 *
 * OOP design
 *   Interface : ITableParser — parse(src: string): ParsedTable[]
 *   Abstract base : BaseTableParser — shared Markdown-table line extraction
 *   Concrete : TestingMdParser, ResultsMdParser (Strategy pattern)
 *   Exporter composes one or more parsers (SRP; Exporter does not parse).
 */

import * as fs from 'fs';
import * as path from 'path';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ParsedCell {
  raw: string;
  value: string | number;
  blocked: boolean;
}

export interface ParsedRow {
  [header: string]: ParsedCell;
}

export interface ParsedTable {
  title: string;
  headers: string[];
  rows: ParsedRow[];
}

export interface PaperTables {
  generatedAt: string;
  sourceFiles: string[];
  tables: ParsedTable[];
  blockedCount: number;
  measuredCount: number;
}

// ─── Interface ───────────────────────────────────────────────────────────────

export interface ITableParser {
  readonly sourcePath: string;
  parse(src: string): ParsedTable[];
}

// ─── Abstract base ───────────────────────────────────────────────────────────

/**
 * BaseTableParser — Template Method.
 * Provides parseMarkdownTable() shared utility.
 * Subclasses implement sectionTables() to slice the document into sections.
 */
export abstract class BaseTableParser implements ITableParser {
  abstract readonly sourcePath: string;
  abstract parse(src: string): ParsedTable[];

  /** Extract all Markdown pipe-tables from a text block. */
  protected parseMarkdownTable(title: string, block: string): ParsedTable | null {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('|'));
    if (lines.length < 3) return null; // need header + separator + ≥1 data row

    const splitCells = (line: string): string[] =>
      line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());

    const headers = splitCells(lines[0]);
    // lines[1] is the separator row (---|---|...)
    const dataLines = lines.slice(2);

    const rows: ParsedRow[] = dataLines.map((line) => {
      const cells = splitCells(line);
      const row: ParsedRow = {};
      headers.forEach((h, i) => {
        const raw = cells[i] ?? '';
        const blocked =
          raw === 'BLOCKED' ||
          raw === 'TBD' ||
          raw === '[TBD]' ||
          raw.startsWith('BLOCKED') ||
          raw === '';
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

// ─── Concrete parsers ─────────────────────────────────────────────────────────

/**
 * TestingMdParser — extracts the "Results log" table from TESTING.md.
 * Strategy: target the table under "## Results log".
 */
export class TestingMdParser extends BaseTableParser {
  readonly sourcePath: string;

  constructor(docsDir: string) {
    super();
    this.sourcePath = path.join(docsDir, 'TESTING.md');
  }

  parse(src: string): ParsedTable[] {
    // Find the Results log table (starts after "## Results log")
    const match = src.match(/## Results log\s*\n([\s\S]*?)(?=\n##|\n---|\z)/);
    if (!match) return [];
    const table = this.parseMarkdownTable(
      'Phase test results (TESTING.md § Results log)',
      match[1],
    );
    return table ? [table] : [];
  }
}

/**
 * ResultsMdParser — extracts every Markdown table from RESULTS.md.
 * Strategy: iterate over all headings and their following table content.
 */
export class ResultsMdParser extends BaseTableParser {
  readonly sourcePath: string;

  constructor(docsDir: string) {
    super();
    this.sourcePath = path.join(docsDir, 'RESULTS.md');
  }

  parse(src: string): ParsedTable[] {
    // Split on "###" or "##" headings.
    const sections = src.split(/\n(?=#{2,3} )/);
    const tables: ParsedTable[] = [];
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

// ─── Exporter ─────────────────────────────────────────────────────────────────

class PaperTableExporter {
  private readonly parsers: ITableParser[];
  private readonly outputPath: string;

  constructor(docsDir: string, outputPath: string) {
    this.outputPath = outputPath;
    // Composed, not inherited.
    this.parsers = [new TestingMdParser(docsDir), new ResultsMdParser(docsDir)];
  }

  run(): void {
    const allTables: ParsedTable[] = [];
    const sourceFiles: string[] = [];

    for (const parser of this.parsers) {
      if (!fs.existsSync(parser.sourcePath)) {
        console.warn(`  SKIP — ${parser.sourcePath} not found`);
        continue;
      }
      const src = fs.readFileSync(parser.sourcePath, 'utf-8');
      const tables = parser.parse(src);
      allTables.push(...tables);
      sourceFiles.push(parser.sourcePath);
      console.log(`  Parsed ${tables.length} table(s) from ${path.basename(parser.sourcePath)}`);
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

    const output: PaperTables = {
      generatedAt: new Date().toISOString(),
      sourceFiles,
      tables: allTables,
      blockedCount: blocked,
      measuredCount: measured,
    };

    fs.writeFileSync(this.outputPath, JSON.stringify(output, null, 2), 'utf-8');
    console.log(`\n  Tables : ${allTables.length}`);
    console.log(`  Measured cells  : ${measured}`);
    console.log(`  BLOCKED cells   : ${blocked}`);
    console.log(`  Output : ${this.outputPath}`);

    if (blocked > 0) {
      console.warn(
        `\n  WARNING: ${blocked} cell(s) are BLOCKED. ` +
          `Fill them when datasets and trained weights are available.`,
      );
    }
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const docsDir = path.resolve(__dirname, '../docs');
const outputPath = path.resolve(docsDir, 'paper-tables.json');

console.log('\n=== SentinelVision — Export paper tables ===\n');
new PaperTableExporter(docsDir, outputPath).run();
