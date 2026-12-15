import { contentImageIds } from "@/lib/content";
import { resolvePublished } from "@/server/customers";
import { codeGateOpen } from "@/server/customer-access";
import { assetOwner, serveAsset } from "@/server/media";
import { notFoundResponse } from "@/server/image-response";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ token: string; assetId: string }> }) {
  const { token, assetId } = await params;
  const pub = await resolvePublished(token);
  if (!pub) return notFoundResponse();
  if (!codeGateOpen(pub, req.headers.get("cookie"))) return notFoundResponse();
  // Bare bilder som tilhører kunden og er brukt i den publiserte versjonen (hero, pakker, galleri).
  if (!contentImageIds(pub.content).includes(assetId)) return notFoundResponse();
  if ((await assetOwner(assetId)) !== pub.customerId) return notFoundResponse();
  const served = await serveAsset(assetId);
  return served ? served.response : notFoundResponse();
}
