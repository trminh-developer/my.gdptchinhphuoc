import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listTeams, createTeam } from "@/modules/teams/teams.service";
import { createTeamSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const branchId = req.nextUrl.searchParams.get("branchId") ?? undefined;
    const data = await listTeams(branchId);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = createTeamSchema.parse(body);
    const created = await createTeam(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
