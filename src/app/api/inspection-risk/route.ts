import models from "@/lib/inspectionCalibration.json";
import { estimate, calibrated } from "@/lib/inspectionRisk";
import audit from "@/lib/inspectionAudit.json";

export function GET(req: Request) {
  return Response.json(
    new URL(req.url).searchParams.get("version") === "calibrated"
      ? models
      : audit,
  );
}
export async function POST(req: Request) {
  try {
    const { study, age, length, spans, structure } = await req.json();
    return Response.json(
      structure !== undefined
        ? calibrated(study, age, length, spans, structure)
        : estimate(study, age, length, spans),
    );
  } catch {
    return Response.json(
      {
        error:
          "Check experiment, age in years, length in metres, span count and structural form.",
      },
      { status: 400 },
    );
  }
}
