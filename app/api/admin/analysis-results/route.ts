import { insightFailure, insightOwner, insightResponse, insightStorage, InsightRequestError } from "../../../_service/insight/insight-request.ts";

export async function GET(request: Request) {
  try {
    const { ownerId } = await insightOwner(request);
    const db = insightStorage();
    const ids = new Set<string>();
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await db.from("current_deleted_analysis_results")
        .select("lecture_id").eq("owner_id", ownerId).order("lecture_id").order("material_id")
        .range(offset, offset + pageSize - 1);
      if (error) throw new InsightRequestError("REPORT_STORAGE_UNAVAILABLE", 503);
      for (const row of data) ids.add(row.lecture_id);
      if (data.length < pageSize) break;
    }
    return insightResponse({ deletedLectureIds: [...ids] });
  } catch (error) { return insightFailure(error); }
}
