import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listMembershipHistories } from "@/modules/memberships/memberships.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const data = await listMembershipHistories(
      sp.get("doanSinhId") ?? undefined,
      sp.get("branchId") ?? undefined,
    );
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
