import vike from "@vikejs/hono";
import { Hono } from "hono";
import type { Server } from "vike/types";
import { serveImage } from "./pages/image.server";

const app = new Hono();

app.get("/", (c) => c.redirect("https://github.com/sevenc-nanashi/scribble"));

app.all("/image", async (c) => {
  const request = c.req.raw;
  try {
    return await serveImage(request, new URL(request.url).searchParams);
  } catch (error) {
    console.error("Failed to serve image:", error);
    return c.text("Failed to serve image", 500);
  }
});

vike(app);

export default { fetch: app.fetch } satisfies Server;
