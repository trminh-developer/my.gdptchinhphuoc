import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { getTeamById, updateTeam, deleteTeam } from "@/modules/teams/teams.service";
import { updateTeamSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await getAuthUser(req);
    const { id } = await params;
    const data = await getTeamById(id);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const body = await req.json();
    const parsed = updateTeamSchema.parse(body);
    const updated = await updateTeam(id, parsed, user);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const result = await deleteTeam(id, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
