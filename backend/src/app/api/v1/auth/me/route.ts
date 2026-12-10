import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}
