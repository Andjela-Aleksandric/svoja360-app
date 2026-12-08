import { logWorkoutAction } from "@/app/actions/workouts";
import { getViewer } from "@/lib/auth";

export async function POST(request: Request) {
  const origin = request.headers.get("Origin");
  if (request.headers.get("Sec-Fetch-Site") !== "same-origin" && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }

  const viewer = await getViewer();
  const body = await request.json().catch(() => null);
  if (!viewer?.client || body?.owner !== viewer.userId) {
    return new Response(null, { status: 403 });
  }

  const result = await logWorkoutAction(body.workout);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}
