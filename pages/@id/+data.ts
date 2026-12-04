import { render } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { renderMarkdown } from "./markdown";
import { getChunks, getFile, publishedPrefix } from "./sync";

export type Data = Awaited<ReturnType<typeof data>>;

export async function data(pageContext: PageContextServer) {
  const pageId = `${publishedPrefix}${pageContext.routeParams["*"].toLowerCase()}.md`;
  let page;
  let chunks;
  try {
    page = await getFile(pageId);
    if (page) chunks = await getChunks(page.children);
  } catch (error) {
    console.error("Failed to read page data:", error);
    throw render(404);
  }

  const pagePath = page?.path.match(/^scribble\/(.+)\.md$/)?.[1];
  if (!page || pagePath === undefined || chunks === undefined)
    throw render(404);

  return {
    html: await renderMarkdown(chunks.join(""), pageId),
    segments: pagePath.split("/"),
    revision: parseInt(page._rev.split("-")[0], 10),
  };
}
