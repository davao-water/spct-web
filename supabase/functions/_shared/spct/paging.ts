/** Page numbering starts at 1; 10, 20, 50 or 100 rows, 20 by default. */
export function paging(query: URLSearchParams) {
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);
  const asked = Number.parseInt(query.get("pageSize") ?? "20", 10);
  const pageSize = [10, 20, 50, 100].includes(asked) ? asked : 20;
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** A whitelisted sort with the id as the final tie-breaker. */
export function sorting(query: URLSearchParams, sorts: Record<string, string>, fallback: string, idColumn: string) {
  const column = sorts[query.get("sort") ?? ""] ?? sorts[fallback];
  const direction = query.get("direction") === "desc" ? "desc" : "asc";
  return [...column.split(", ").map((c) => `${c} ${direction}`), `${idColumn} ${direction}`].join(", ");
}

/** A real calendar day as YYYY-MM-DD ("2027-02-30" is not), safe to cast to date. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
