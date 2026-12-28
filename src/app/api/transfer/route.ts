import data from "@/lib/transferAudit.json";
export function GET() {
  return Response.json(data);
}
