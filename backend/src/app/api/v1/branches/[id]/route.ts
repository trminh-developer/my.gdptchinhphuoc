import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { getBranchById, updateBranch, deleteBranch } from "@/modules/branches/branches.service";
import { updateBranchSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await getAuthUser(req);
    const { id } = await params;
    const data = await getBranchById(id);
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
    const parsed = updateBranchSchema.parse(body);
    const updated = await updateBranch(id, parsed, user);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const result = await deleteBranch(id, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
