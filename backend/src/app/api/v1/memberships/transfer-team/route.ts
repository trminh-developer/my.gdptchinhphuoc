import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { transferTeam } from "@/modules/memberships/memberships.service";
import { transferTeamSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = transferTeamSchema.parse(body);
    const result = await transferTeam(parsed, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
