import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { endPositionAssignment } from "@/modules/positions/positions.service";
import { endPositionSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const body = await req.json();
    const parsed = endPositionSchema.parse(body);
    const updated = await endPositionAssignment(id, parsed, user);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
