import study from "@/lib/conditionStudy.json";
import { conditionCases } from "@/lib/conditionCases";

export function GET() {
  return Response.json({
    purpose: "Retrospective condition classification. No safety assessment or forecast.",
    deteriorationRisk: null,
    reason: "No matched follow-up grades at a defined horizon with repair history.",
    bridges: { ...study.bridges, records: conditionCases(), threshold: 0.5,
      target: "Very serious damage vs repair indicated. Higher score favors very serious.",
      split: "Assam and Goa train, Kerala and Gujarat test. Region CV is a separate analysis.",
      ratingSource: "https://openjicareport.jica.go.jp/pdf/12150884_02.pdf",
      measurementSource: "https://openjicareport.jica.go.jp/pdf/12150884_03.pdf" },
    spans: { ...study.spans, labels: ["most severe", "moderately severe", "less severe"],
      split: "Same site. Each test fold excludes the corresponding span on both carriageways.",
      source: "https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf" },
  });
}
