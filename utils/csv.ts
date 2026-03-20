export type CsvParseOptions = {
  delimiter?: string;
};

// Minimal RFC4180-style CSV parser:
// - Supports quoted fields, escaped quotes ("")
// - Supports newlines inside quoted fields
// - Handles LF and CRLF
// - Does not attempt type coercion
export function parseCsv(text: string, options: CsvParseOptions = {}): string[][] {
  const delimiter = options.delimiter ?? ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const pushField = () => {
    row.push(field);
    field = '';
  };

  const pushRow = () => {
    // Avoid pushing a final completely-empty row (common with trailing newline)
    if (row.length === 1 && row[0] === '' && rows.length > 0) {
      row = [];
      return;
    }
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        const next = text[i + 1];
        if (next === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      pushField();
      continue;
    }

    if (ch === '\r') {
      continue;
    }

    if (ch === '\n') {
      pushField();
      pushRow();
      continue;
    }

    field += ch;
  }

  pushField();
  if (row.length > 1 || row[0] !== '') {
    pushRow();
  }

  // Trim completely-empty rows
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

