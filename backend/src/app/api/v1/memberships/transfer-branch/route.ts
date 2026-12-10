import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { transferBranch } from "@/modules/memberships/memberships.service";
import { transferBranchSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = transferBranchSchema.parse(body);
    const result = await transferBranch(parsed, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
