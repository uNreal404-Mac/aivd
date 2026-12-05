import { creationMediaResponse } from "@/lib/creation-media-route";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return creationMediaResponse(request, id, "poster");
}
