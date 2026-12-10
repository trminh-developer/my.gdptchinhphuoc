import { NextRequest } from "next/server";
import { DoanSinhStatus } from "@prisma/client";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listDoanSinhs, createDoanSinh } from "@/modules/doan-sinh/doan-sinh.service";
import { createDoanSinhSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status") as DoanSinhStatus | null;
    const data = await listDoanSinhs(
      {
        search: sp.get("search") ?? undefined,
        branchId: sp.get("branchId") ?? undefined,
        teamId: sp.get("teamId") ?? undefined,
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
    const parsed = createDoanSinhSchema.parse(body);
    const created = await createDoanSinh(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
