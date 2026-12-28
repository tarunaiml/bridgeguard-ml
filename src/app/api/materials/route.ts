import study from "@/lib/materialStudy.json";
export function GET() {
  return Response.json({
    ...study,
    researchOnly: true,
    forecastValidated: false,
  });
}
