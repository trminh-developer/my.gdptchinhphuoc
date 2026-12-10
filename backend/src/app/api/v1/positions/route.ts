import { NextRequest } from "next/server";
import { PositionScope } from "@prisma/client";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listPositions } from "@/modules/positions/positions.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const scopeType = sp.get("scopeType") as PositionScope | null;
    const branchId = sp.get("branchId") ?? undefined;
    const data = await listPositions(scopeType ?? undefined, branchId);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
