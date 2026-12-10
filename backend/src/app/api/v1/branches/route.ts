import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listBranches, createBranch } from "@/modules/branches/branches.service";
import { createBranchSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const data = await listBranches();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = createBranchSchema.parse(body);
    const created = await createBranch(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
