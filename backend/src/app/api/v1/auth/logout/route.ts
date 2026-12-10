import { ok } from "@/common/filters/api-error";

export async function POST() {
  const res = ok({ message: "Đã đăng xuất" });
  res.cookies.delete("gdpt_token");
  return res;
}
