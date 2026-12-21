import cases from "@/lib/indiaInspections.json";

export function GET() {
  const fields = Object.keys(cases[0]) as (keyof typeof cases[number])[];
  const rows = [fields, ...cases.map(row => fields.map(field => row[field]))];
  const csv = rows.map(row => row.map(value =>
    '"' + String(value).replaceAll('"', '""') + '"'
  ).join(",")).join("\r\n");

  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="BridgeGuard-ML-India-inspections.csv"',
    },
  });
}
