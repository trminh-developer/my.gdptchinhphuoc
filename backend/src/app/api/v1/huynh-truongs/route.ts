import { NextRequest } from "next/server";
import { HuynhTruongStatus } from "@prisma/client";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listHuynhTruongs, createHuynhTruong } from "@/modules/huynh-truong/huynh-truong.service";
import { createHuynhTruongSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status") as HuynhTruongStatus | null;
    const data = await listHuynhTruongs(
      {
        search: sp.get("search") ?? undefined,
        branchId: sp.get("branchId") ?? undefined,
        status: statusParam ?? undefined,
      },
      user,
    );
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = createHuynhTruongSchema.parse(body);
    const created = await createHuynhTruong(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
