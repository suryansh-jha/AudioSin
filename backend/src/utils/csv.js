// Minimal RFC 4180 CSV reader/writer (no dependency).
// Handles quoted fields, commas and line breaks inside quotes,
// doubled quotes, CRLF line endings and a UTF-8 byte-order mark.

export function parseCsv(text) {
    const source = String(text).replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < source.length; i += 1) {
        const char = source[i];

        if (quoted) {
            if (char === '"') {
                if (source[i + 1] === '"') {
                    field += '"';
                    i += 1;
                } else {
                    quoted = false;
                }
            } else {
                field += char;
            }
        } else if (char === '"') {
            quoted = true;
        } else if (char === ",") {
            row.push(field);
            field = "";
        } else if (char === "\n" || char === "\r") {
            if (char === "\r" && source[i + 1] === "\n") i += 1;
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (quoted) {
        throw new Error("CSV: unterminated quoted field.");
    }

    if (field !== "" || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    // Drop completely empty lines.
    return rows.filter((r) => r.some((value) => value.trim() !== ""));
}

// Returns an array of objects keyed by the (trimmed) header row.
export function parseCsvObjects(text) {
    const [header, ...rows] = parseCsv(text);
    if (!header) return [];
    const keys = header.map((h) => h.trim());
    return rows.map((row) =>
        Object.fromEntries(keys.map((key, index) => [key, (row[index] ?? "").trim()]))
    );
}

function escape(value) {
    if (value === null || value === undefined) return "";
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, columns) {
    const lines = [columns.map(escape).join(",")];
    for (const row of rows) {
        lines.push(columns.map((column) => escape(row[column])).join(","));
    }
    return lines.join("\n") + "\n";
}
