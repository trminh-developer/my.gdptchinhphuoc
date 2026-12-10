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
    res.cookies.set("gdpt_token", result.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
