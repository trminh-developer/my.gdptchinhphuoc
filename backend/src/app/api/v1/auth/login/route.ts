import { NextRequest } from "next/server";
import { login } from "@/modules/auth/auth.service";
import { loginSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const result = await login(parsed.username, parsed.password);
    const res = ok(result);
    const isProd = process.env.NODE_ENV === "production";
    res.cookies.set("gdpt_token", result.token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
