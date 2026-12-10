import { NextRequest } from "next/server";
import { AssignmentStatus } from "@prisma/client";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listPositionAssignments, assignPosition } from "@/modules/positions/positions.service";
import { assignPositionSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") as AssignmentStatus | null;
    const data = await listPositionAssignments({
      status: status ?? undefined,
      branchId: sp.get("branchId") ?? undefined,
      teamId: sp.get("teamId") ?? undefined,
      personId: sp.get("personId") ?? undefined,
    });
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = assignPositionSchema.parse(body);
    const created = await assignPosition(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
