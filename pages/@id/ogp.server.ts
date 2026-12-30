// Workers の HTMLRewriter は DOM の型定義に含まれない。
declare class HTMLRewriter {
  on(
    selector: string,
    handlers: { element(el: Pick<Element, "getAttribute">): void },
  ): this;
  transform(response: Response): Response;
}

function publicUrl(href: string, base?: URL) {
  const url = URL.parse(href, base);
  if (
    !url ||
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    !/\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(?:localhost|local|internal)$/i.test(url.hostname) ||
    url.hostname === "scribble.sevenc7c.com" ||
    url.hostname.endsWith(".workers.dev")
  )
    return;
  return url;
}

async function readPreview(url: URL) {
  const signal = AbortSignal.timeout(2000);
  for (let i = 0; i <= 3; i++) {
    const response = await fetch(url, { redirect: "manual", signal });
    const location = response.headers.get("location");
    if (location && response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const next = publicUrl(location, url);
      if (!next) return;
      url = next;
      continue;
    }
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("text/html")
    ) {
      await response.body?.cancel();
      return;
    }

    const meta = new Map<string, string>();
    let done = false;
    const page = new HTMLRewriter()
      .on("meta[property]", {
        element(el) {
          const key = el.getAttribute("property");
          const value = el.getAttribute("content")?.trim();
          if (key && value && !meta.has(key)) meta.set(key, value);
        },
      })
      .on("body", {
        element() {
          done = true;
        },
      })
      .transform(response);
    const reader = page.body?.getReader();
    if (!reader) return;
    try {
      let size = 0;
      while (!done && size < 256 * 1024) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
      }
    } finally {
      await reader.cancel();
    }
    const title = meta.get("og:title");
    if (!title) return;
    const image = meta.get("og:image");
    return {
      title: title.slice(0, 200),
      description: meta.get("og:description")?.slice(0, 400),
      image: image && publicUrl(image, url)?.href,
    };
  }
}

export async function getPreview(href: string) {
  const url = publicUrl(href);
  if (!url) return;
  url.hash = "";
  try {
    const cache = await caches.open("ogp-v1");
    const cached = await cache.match(url.href);
    if (cached)
      return (await cached.json()) as Awaited<
        ReturnType<typeof readPreview>
      > | null;
    const preview = await readPreview(url);
    await cache.put(
      url.href,
      Response.json(preview ?? null, {
        headers: { "Cache-Control": `public, max-age=${preview ? 3600 : 300}` },
      }),
    );
    return preview;
  } catch (error) {
    console.warn("Failed to load link preview:", error);
  }
}
