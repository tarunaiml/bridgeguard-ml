import fieldChecks from "@/lib/fieldChecks.json";
import { comparison, validationCases } from "@/lib/validation";
import photos from "@/lib/photoStudy.json";
import inventory from "@/lib/girderStudy.json";

export function GET() {
  return Response.json({
    purpose: "Retrospective research only. No structural safety assessment.",
    threshold: 0.5,
    fieldChecks,
    updated: {
      photo: comparison("photo"),
      external: comparison("external"),
      geographic: comparison("geographic"),
    },
    photo: { positive: "crack vs concrete loss", metrics: photos.result, cases: validationCases("photo") },
    external: { positive: "documented girder material defect", metrics: inventory.results.external, cases: validationCases("external") },
    geographic: { positive: "documented girder material defect", metrics: inventory.results.geographic, cases: validationCases("geographic") },
  });
}
