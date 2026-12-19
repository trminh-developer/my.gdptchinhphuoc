import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { refreshSession } from "@/modules/auth/auth.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    const result = await refreshSession(authUser.id);
    const res = ok(result);
    const isProd = process.env.NODE_ENV === "production";
    res.cookies.set("gdpt_token", result.token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    });
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
