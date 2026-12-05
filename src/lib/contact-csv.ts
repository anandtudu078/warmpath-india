export type ContactInput = {
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
  school: string;
  interests: string[];
  tags: string[];
  skills: string[];
  industry: string | null;
};

type CsvRow = { values: string[]; number: number };

function parseRows(csv: string): CsvRow[] {
  const rows: CsvRow[] = [];
  let values: string[] = [];
  let value = "";
  let quoted = false;
  let rowNumber = 1;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];

    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"' && value.length === 0) {
      quoted = true;
    } else if (character === ",") {
      values.push(value.trim());
      value = "";
    } else if (character === "\n" || character === "\r") {
      values.push(value.trim());
      if (values.some(Boolean)) {
        rows.push({ values, number: rowNumber });
      }
      values = [];
      value = "";
      if (character === "\r" && csv[index + 1] === "\n") {
        index += 1;
      }
      rowNumber += 1;
    } else {
      value += character;
    }
  }

  if (quoted) {
    throw new Error("The CSV contains an unclosed quoted field.");
  }

  values.push(value.trim());
  if (values.some(Boolean)) {
    rows.push({ values, number: rowNumber });
  }

  return rows;
}

function splitList(value: string) {
  return [...new Set(value.split(/[,;|]/).map((item) => item.trim().slice(0, 120)).filter(Boolean))].slice(0, 30);
}

function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function parseContactsCsv(csv: string) {
  const rows = parseRows(csv);

  if (rows.length === 0) {
    throw new Error("The CSV file is empty.");
  }

  if (rows.length > 501) {
    throw new Error("Import up to 500 contacts at a time.");
  }

  const headers = rows[0].values.map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).toLowerCase().replace(/\s+/g, ""),
  );
  const nameIndex = headers.indexOf("name");
  const emailIndex = headers.indexOf("email");

  if (nameIndex < 0 || emailIndex < 0) {
    throw new Error("The CSV must include name and email columns.");
  }

  const field = (row: string[], name: string) => {
    const headerIndex = headers.indexOf(name);
    return headerIndex < 0 ? "" : row[headerIndex] ?? "";
  };
  const contacts: ContactInput[] = [];
  const invalidRows: number[] = [];

  for (const row of rows.slice(1)) {
    const name = row.values[nameIndex]?.trim() ?? "";
    const email = row.values[emailIndex]?.trim().toLowerCase() ?? "";
    const role = field(row.values, "role");
    const company = field(row.values, "company");
    const location = field(row.values, "location");
    const school = field(row.values, "school");
    const industry = field(row.values, "industry");

    if (!name || name.length > 160 || !isValidEmail(email) ||
      [role, company, location, school, industry].some((item) => item.length > 200)) {
      invalidRows.push(row.number);
      continue;
    }

    contacts.push({
      name,
      email,
      role,
      company,
      location,
      school,
      interests: splitList(field(row.values, "interests")),
      tags: splitList(field(row.values, "tags")),
      skills: splitList(field(row.values, "skills")),
      industry: industry.trim() || null,
    });
  }

  return { contacts, invalidRows };
}