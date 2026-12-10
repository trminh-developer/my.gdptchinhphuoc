import { ok } from "@/common/filters/api-error";

export async function POST() {
  const isProd = process.env.NODE_ENV === "production";
  const res = ok({ message: "Đã đăng xuất" });
  res.cookies.set("gdpt_token", "", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
