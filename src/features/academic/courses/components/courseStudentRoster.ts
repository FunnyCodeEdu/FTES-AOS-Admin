import type { StudentEmailView } from "../api/courses.api";

export function filterStudents(students: StudentEmailView[], query: string): StudentEmailView[] {
  const q = query.trim().toLowerCase();
  return q ? students.filter(s => s.username.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) : students;
}

export function buildEmailArray(students: StudentEmailView[]): string[] {
  const seen = new Set<string>();
  return students.flatMap(s => {
    const email = s.email?.trim();
    if (!email || seen.has(email)) return [];
    seen.add(email);
    return [email];
  });
}

export function buildEmailList(students: StudentEmailView[]): string {
  return buildEmailArray(students).join(", ");
}

export function buildRosterCsv(students: StudentEmailView[]): string {
  const cell = (text: string) => {
    // Treat account names/emails as text when opened in Excel.
    const literal = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${literal.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + [["Tên đăng nhập", "Email"], ...students.map(s => [s.username, s.email])]
    .map(row => row.map(cell).join(",")).join("\r\n");
}
