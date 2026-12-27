import { routePassage } from "@/lib/routePassage";

export async function POST(req: Request) {
  try {
    const { scenario_id, features, transfer, references } = await req.json();
    return Response.json({
      status: "ok",
      task: "passage",
      ...routePassage(scenario_id, features, transfer, references),
    });
  } catch (error) {
    return Response.json(
      {
        status: "ERROR",
        message:
          error instanceof Error ? error.message : "Invalid scenario input",
      },
      { status: 400 },
    );
  }
}
