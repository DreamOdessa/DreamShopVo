# Prepare product photos

Use a real photo of the exact product, taken by Dream Odessa or approved by
the photographer or supplier for storefront use. Do not use search-result
thumbnails or substitute a similar flavor, cut, serving size, or package.

1. Copy `product-media.example.json` to `product-media.json`.
2. Replace the sample with the exact catalog slug, a direct HTTPS URL or a
   local `file` path relative to your manifest, a Ukrainian alt description,
   and the credit, license, and permission record. Do not use a URL with a
   temporary access token if you intend to keep or share the provenance file.
3. From `apps/web`, run:

   ```sh
   npm run prepare:product-media -- --manifest scripts/product-media.json
   ```

4. Review the WebPs in `product-media-output/`, then add approved files
   through the existing admin media flow. Keep the generated provenance
   `manifest.json` private. The script never writes to Supabase, R2, or the
   live catalog.

Requires ImageMagick 7 (`magick`) and Node 22+. It respects the original
aspect ratio and photographed labeling, sets a neutral backdrop, removes
metadata and exports 1600 × 1600 WebP. It does not retouch or generate products.
