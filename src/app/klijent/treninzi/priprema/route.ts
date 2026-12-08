import { getViewer } from "@/lib/auth";
import { getActiveProgramId, getProgramTree } from "@/lib/data/strength";
import { offlinePlanPaths } from "@/lib/strength/offline-plan";
import { todayISO } from "@/lib/utils/format";

export async function GET() {
  const viewer = await getViewer();
  if (viewer?.role !== "client" || !viewer.client || viewer.client.status === "archived") {
    return new Response(null, { status: 403 });
  }

  const id = await getActiveProgramId(viewer.client.id);
  const program = id ? await getProgramTree(id) : null;
  return Response.json({
    owner: viewer.userId,
    paths: offlinePlanPaths(program, todayISO()),
  }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
