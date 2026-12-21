import { createClient } from "../../../../lib/supabase/server";
import { communityId, getCommunityFlags, reviewPhotoBucket, reviewPhotoPath } from "../../../../lib/community/data";
import { communityPhotoOutputLimit, normalizeReviewPhoto } from "../../../../lib/community/photo";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!communityId.test(id) || !(await getCommunityFlags()).photos) return missing();
  const client = await createClient();
  // Private Storage RLS distinguishes owner/admin previews from published photos.
  const result = await client.storage.from(reviewPhotoBucket).download(reviewPhotoPath(id));
  if (result.error || !result.data || result.data.size > communityPhotoOutputLimit) return missing();
  try {
    const raster = await normalizeReviewPhoto(await result.data.arrayBuffer());
    return new Response(raster, { headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    } });
  } catch { return missing(); }
}
