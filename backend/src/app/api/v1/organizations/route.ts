import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { getOrganizationOverview } from "@/modules/organizations/organizations.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const data = await getOrganizationOverview();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
