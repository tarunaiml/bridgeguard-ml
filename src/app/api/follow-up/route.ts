import data from "@/lib/railRounds.json";
export function GET() {
  return Response.json(data);
}
