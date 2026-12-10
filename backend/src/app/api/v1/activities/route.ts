import { NextRequest } from "next/server";
import { ActivityStatus } from "@prisma/client";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listActivities, createActivity } from "@/modules/activities/activities.service";
import { createActivitySchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") as ActivityStatus | null;
    const data = await listActivities(user, {
      branchId: sp.get("branchId") ?? undefined,
      status: status ?? undefined,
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
    const parsed = createActivitySchema.parse(body);
    const created = await createActivity(user, parsed);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
