/** Split CSV text into [{ line, cells }]. Handles quotes, and commas and line ends inside them. */
function parse(text, separator) {
  const rows = [];
  let line = 1, cells = [], cell = "", quoted = false, start = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.some((c) => c.trim())) rows.push({ line: start, cells: cells.map((c) => c.trim()) });
    cells = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === separator) {
      cells.push(cell);
      cell = "";
    } else if (c === "\n") {
      endRow();
      start = line;
    } else cell += c;
  }
  endRow();
  return rows;
}

export function importContacts(text) {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const head = clean.split("\n")[0];
  const [header, ...rows] = parse(clean, head.includes(";") && !head.includes(",") ? ";" : ",");
  const columns = (header?.cells ?? []).map((c) => c.toLowerCase());
  const contacts = [], rejected = [], seen = new Set();
  for (const { line, cells } of rows) {
    const [name, email, phone] = ["name", "email", "phone"].map((c) => cells[columns.indexOf(c)] ?? "");
    const reason = !name ? "no name" : !email.includes("@") ? "no valid email"
      : seen.has(email.toLowerCase()) ? "email was in the file before" : null;
    if (reason) rejected.push({ line, reason });
    else {
      seen.add(email.toLowerCase());
      contacts.push({ name, email, phone });
    }
  }
  return { contacts, rejected };
}
