import Papa from "papaparse";
import { MAX_IMPORT_ROWS, extensionOf, fileValidationError } from "@/lib/validation";
import { toISODate } from "@/lib/utils";

export interface RawTable {
  headers: string[];
  rows: string[][];
  fileName: string;
  sheetName: string | null;
}

export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFileError";
  }
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : toISODate(value);
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function normaliseMatrix(matrix: unknown[][]): RawTable["rows"] {
  return matrix.map((row) => row.map(cellToString));
}

function finishTable(
  matrixRaw: unknown[][],
  fileName: string,
  sheetName: string | null,
): RawTable {
  const matrix = normaliseMatrix(matrixRaw).filter((row) => row.some((cell) => cell.trim() !== ""));

  if (matrix.length < 2) {
    throw new ImportFileError(
      "That file only has a header row. Add at least one lead and upload it again.",
    );
  }
  if (matrix.length - 1 > MAX_IMPORT_ROWS) {
    throw new ImportFileError(
      `That file has ${matrix.length - 1} rows and the limit is ${MAX_IMPORT_ROWS}. Split it into smaller files.`,
    );
  }

  const headerRow = matrix[0] ?? [];
  const headers = headerRow.map((header, index) => {
    const trimmed = header.trim();
    return trimmed === "" ? `Column ${index + 1}` : trimmed;
  });

  if (headers.length === 0) {
    throw new ImportFileError("We couldn't find a header row in that file.");
  }

  const rows = matrix.slice(1).map((row) => {
    const padded = [...row];
    while (padded.length < headers.length) padded.push("");
    return padded.slice(0, headers.length);
  });

  return { headers, rows, fileName, sheetName };
}

async function parseCsv(file: File): Promise<RawTable> {
  const text = await file.text();
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
  });

  if (result.errors.length > 0) {
    const fatal = result.errors.find((error) => error.type === "Delimiter");
    if (fatal) {
      throw new ImportFileError(
        "We couldn't detect the columns in that CSV. Make sure it's comma or semicolon separated.",
      );
    }
  }

  return finishTable(result.data, file.name, null);
}

async function parseWorkbook(file: File): Promise<RawTable> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    throw new ImportFileError("That workbook doesn't contain any sheets.");
  }
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new ImportFileError("That sheet couldn't be read. Try re-saving it as .xlsx.");
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
  });

  return finishTable(matrix, file.name, sheetName);
}

/** Validates the file, then parses it into a header row + string matrix. */
export async function parseFile(file: File): Promise<RawTable> {
  const validationError = fileValidationError(file);
  if (validationError) throw new ImportFileError(validationError);

  const extension = extensionOf(file.name);
  if (extension === ".csv") return parseCsv(file);
  if (extension === ".xlsx" || extension === ".xls") return parseWorkbook(file);

  throw new ImportFileError("Only .csv, .xlsx and .xls files are supported.");
}
