import { serveImage } from "./image.server";

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  if (url.pathname !== "/image") return;

  try {
    return await serveImage(request, url.searchParams);
  } catch (error) {
    console.error("Failed to serve image:", error);
    return new Response("Failed to serve image", { status: 500 });
  }
}
