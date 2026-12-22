import study from "@/lib/deckStudy.json";
import { deckScore } from "@/lib/deckScore";

export function GET() {
  return Response.json({
    ...study,
    purpose: "Research only. Screens deck crack descriptions. No health or failure probability.",
    units: "Raw indirect ultrasonic pulse velocity in km/s and vertical rebound number. Score range 0 to 1.",
    records: study.records.map(row => row.site === "Delhi"
      ? { ...row, evaluation: "held-out Delhi span" }
      : { ...row, evaluation: "independent site", score: deckScore(row.velocity, row.rebound) }),
  });
}
