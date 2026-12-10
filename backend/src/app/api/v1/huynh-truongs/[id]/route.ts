import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import {
  getHuynhTruongById,
  updateHuynhTruong,
  deleteHuynhTruong,
} from "@/modules/huynh-truong/huynh-truong.service";
import { updateHuynhTruongSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const data = await getHuynhTruongById(id, user);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const body = await req.json();
    const parsed = updateHuynhTruongSchema.parse(body);
    const updated = await updateHuynhTruong(id, parsed, user);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const result = await deleteHuynhTruong(id, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
