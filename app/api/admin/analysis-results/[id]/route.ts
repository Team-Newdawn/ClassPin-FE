import { insightFailure, insightOwner, insightStorage, InsightRequestError } from "../../../../_service/insight/insight-request.ts";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { ownerId } = await insightOwner(request);
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new InsightRequestError("NOT_FOUND", 404);
    const { data, error } = await insightStorage().rpc("delete_lecture_analysis_result", {
      target_lecture: id, target_owner: ownerId,
    });
    if (error) throw new InsightRequestError("REPORT_STORAGE_UNAVAILABLE", 503);
    if (!data) throw new InsightRequestError("NOT_FOUND", 404);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return insightFailure(error); }
}
