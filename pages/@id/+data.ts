import { render } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { useConfig } from "vike-vue/useConfig";
import { renderMarkdown } from "./markdown";
import { getChunks, getFile, publishedPrefix } from "./sync";

export type Data = Awaited<ReturnType<typeof data>>;

export async function data(pageContext: PageContextServer) {
  // Capture pageContext before the first await for Vike's sync hook.
  const config = useConfig();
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

  const segments = pagePath.split("/");
  const { html, description } = await renderMarkdown(chunks.join(""), pageId);
  config({
    title: `${segments.join(" / ")} - 名前のない走り書き。`,
    ...(description ? { description } : {}),
  });

  return {
    html,
    segments,
    revision: parseInt(page._rev.split("-")[0], 10),
  };
}
