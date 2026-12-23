import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";
import { posix } from "node:path";
import { env } from "cloudflare:workers";
import { decodeBinary } from "octagonal-wheels/binary";
import * as v from "valibot";
import { getChunks, getFile, imagePrefix, publishedPrefix } from "./@id/sync";

const imageTypes = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".svg", "image/svg+xml"],
]);

const imageQuery = v.object({
  path: v.string(),
  sig: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)),
});

function imageType(path: string) {
  if (
    (path.startsWith(publishedPrefix) || path.startsWith(imagePrefix)) &&
    posix.normalize(path) === path
  ) {
    return imageTypes.get(posix.extname(path).toLowerCase());
  }
}

function sign(path: string) {
  const secret = env.IMAGE_SIGNING_SECRET;
  if (!secret) throw new Error("IMAGE_SIGNING_SECRET is required");
  return createHmac("sha256", secret).update(path).digest();
}

export function imageUrl(path: string) {
  if (!imageType(path)) return;
  const query = new URLSearchParams({ path, sig: sign(path).toString("hex") });
  return `/image?${query}`;
}

export async function serveImage(request: Request, query: URLSearchParams) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  const input = v.safeParse(imageQuery, Object.fromEntries(query));
  if (!input.success) return new Response("Not Found", { status: 404 });
  const { path, sig } = input.output;
  const type = imageType(path);
  if (!type || !timingSafeEqual(sign(path), Buffer.from(sig, "hex"))) {
    return new Response("Not Found", { status: 404 });
  }

  const image = await getFile(path);
  if (!image) return new Response("Not Found", { status: 404 });
  const bytes = decodeBinary(await getChunks(image.children));
  if (bytes.byteLength === 0) return new Response("Not Found", { status: 404 });

  return new Response(request.method === "HEAD" ? new Uint8Array() : bytes, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(bytes.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
