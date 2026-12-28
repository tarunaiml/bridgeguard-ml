import { assess, waveform, coverage } from "@/lib/portable";
export function GET() {
  return Response.json({ purpose: "Research only", coverage });
}
export async function POST(req: Request) {
  try {
    const { task, features, samples } = await req.json();
    if (samples !== undefined && task !== "vibration")
      throw Error("Waveforms require vibration mode.");
    const result =
      samples === undefined
        ? assess(task, features)
        : waveform(samples, features?.ambient);
    return Response.json(result);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Invalid request" },
      { status: 400 },
    );
  }
}
