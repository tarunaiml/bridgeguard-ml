import { estimate } from "@/lib/inspectionRisk";
import audit from "@/lib/inspectionAudit.json";

export function GET() {
  return Response.json(audit);
}
export async function POST(req: Request) {
  try {
    const { study, age, length, spans } = await req.json();
    return Response.json(estimate(study, age, length, spans));
  } catch {
    return Response.json(
      {
        error:
          "Check experiment, age in years, length in metres and span count.",
      },
      { status: 400 },
    );
  }
}
