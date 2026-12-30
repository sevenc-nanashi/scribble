import { posix } from "node:path";
import katexModule from "@vscode/markdown-it-katex";
import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import { imageUrl } from "../image.server";
import { getPreview } from "./ogp.server";
import { imagePrefix, listFiles, publishedPrefix } from "./sync";

// Vite の開発時は CommonJS の exports.default がそのまま渡される。
const katex = katexModule as typeof katexModule | { default: typeof katexModule };

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true,
})
  .use(typeof katex === "function" ? katex : katex.default, {
    throwOnError: false,
  })
  .use(footnote);

// 注釈の括弧を句読点として扱うと、前後に空白のない日本語で ~~ が対応しない。
markdown.inline.ruler2.before("balance_pairs", "footnote_strike", (state) => {
  function adjust(delimiters: typeof state.delimiters) {
    for (const delimiter of delimiters) {
      const { token } = delimiter;
      if (state.tokens[token].content !== "~~") continue;
      if (state.tokens[token - 1]?.type === "footnote_ref") delimiter.close = true;
      if (state.tokens[token + 1]?.type === "footnote_ref") delimiter.open = true;
    }
  }
  adjust(state.delimiters);
  for (const meta of state.tokens_meta) {
    if (meta?.delimiters) adjust(meta.delimiters);
  }
});

const wikiLink =
  /(!?)\[\[([^\[\]\n|#]*)(#[^\[\]\n|]+)?(?:\|([^\[\]\n]+))?\]\]/y;
type WikiLink = {
  embed: boolean;
  target: string;
  fragment: string;
  alias: string | undefined;
};

markdown.inline.ruler.after("image", "wiki_link", (state, silent) => {
  wikiLink.lastIndex = state.pos;
  const match = wikiLink.exec(state.src);
  if (!match || wikiLink.lastIndex > state.posMax) return false;
  const [source, marker, path, fragment = "", alias] = match;
  const target = path.trim();
  const embed = marker === "!";
  const { linkLevel } = state as typeof state & { linkLevel: number };
  if ((!target && !fragment) || (!embed && linkLevel > 0)) return false;

  if (!silent) {
    const token = state.push("wiki_link", "", 0);
    token.content = source;
    token.meta = { embed, target, fragment, alias } satisfies WikiLink;
  }
  state.pos += source.length;
  return true;
});

function videoPlayer(href: string) {
  const url = URL.parse(href);
  if (!url || !["http:", "https:"].includes(url.protocol)) return;
  const { hostname, pathname, searchParams } = url;
  const path = hostname + pathname;
  const youtube = /^(?:(?:www|m)\.)?youtube\.com\/watch$/.test(path)
    ? searchParams.get("v")
    : path.match(
        /^(?:youtu\.be|(?:(?:www|m)\.)?youtube\.com\/(?:shorts|live|embed))\/([^/]+)$/,
      )?.[1];
  if (youtube && /^[\w-]{11}$/.test(youtube))
    return {
      title: "YouTube",
      src: `https://www.youtube-nocookie.com/embed/${youtube}`,
    };

  const nico = path.match(
    /^(?:nico\.ms|(?:(?:www|sp)\.)?nicovideo\.jp\/watch)\/((?:sm|so|nm)?\d+)$/,
  );
  if (nico)
    return {
      title: "ニコニコ動画",
      src: `https://embed.nicovideo.jp/watch/${nico[1]}`,
    };
}

async function embedPreviews(tokens: ReturnType<typeof markdown.parse>) {
  const previews = new Map<string, ReturnType<typeof getPreview>>();
  const updates: Promise<void>[] = [];
  const breaks = new Set(["softbreak", "hardbreak"]);
  for (const [index, token] of tokens.entries()) {
    const children = token.children;
    if (!children || tokens[index - 1]?.type !== "paragraph_open") continue;
    for (let i = 0; i < children.length; i++) {
      const link = children[i];
      if (
        link.type !== "link_open" ||
        link.markup !== "linkify" ||
        (i > 0 && !breaks.has(children[i - 1].type)) ||
        children[i + 2]?.type !== "link_close" ||
        (children[i + 3] && !breaks.has(children[i + 3].type))
      )
        continue;
      const href = link.attrGet("href");
      if (typeof href !== "string" || !/^https?:\/\//i.test(href)) continue;
      const player = videoPlayer(href);
      if (player) {
        link.type = "html_inline";
        link.content = `<iframe src="${player.src}" title="${player.title}" loading="lazy" allowfullscreen></iframe>`;
        children.splice(i + 1, 2);
        continue;
      }
      const label = children[i + 1];
      let preview = previews.get(href);
      if (!preview) {
        if (previews.size >= 12) continue;
        preview = getPreview(href);
        previews.set(href, preview);
      }
      updates.push(
        preview.then((data) => {
          if (!data) return;
          const escape = (value: string) =>
            markdown.utils.escapeHtml(markdown.utils.unescapeAll(value));
          const description = data.description
            ? `<span>${escape(data.description)}</span>`
            : "";
          const image = data.image
            ? `<img src="${escape(data.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
            : "";
          link.attrSet("class", "link-preview");
          label.type = "html_inline";
          label.content = `<span><strong>${escape(data.title)}</strong>${description}<small>${escape(new URL(href).hostname)}</small></span>${image}`;
        }),
      );
    }
  }
  await Promise.all(updates);
}

markdown.renderer.rules.link_open = (tokens, index, options, _env, self) => {
  tokens[index].attrSet("rel", "nofollow noopener noreferrer");
  return self.renderToken(tokens, index, options);
};

markdown.renderer.rules.wiki_link = (tokens, index, options, _env, self) => {
  const token = tokens[index];
  const text = markdown.utils.escapeHtml(token.content);
  if (token.tag === "img") return self.renderToken(tokens, index, options);
  if (token.tag === "a")
    return `${self.renderToken(tokens, index, options)}${text}</a>`;
  return text;
};

function resolveId(target: string, pageId: string, ids: string[]) {
  const path = target.toLowerCase();
  const relative = posix.join(posix.dirname(pageId), path);
  const absolute = path.startsWith(publishedPrefix)
    ? posix.normalize(path)
    : posix.join(publishedPrefix, path);
  const direct =
    ids.find((id) => id.toLowerCase() === relative) ??
    ids.find((id) => id.toLowerCase() === absolute) ??
    ids.find((id) => id.toLowerCase() === path);
  if (direct || path.startsWith(".")) return direct;

  const matching = ids.filter((id) => id.toLowerCase().endsWith(`/${path}`));
  if (matching.length === 1) return matching[0];
}

export async function renderMarkdown(content: string, pageId: string) {
  const env = {};
  const tokens = markdown.parse(content, env);
  const links = tokens.flatMap(
    (token) =>
      token.children?.filter((child) => child.type === "wiki_link") ?? [],
  );
  const [ids, imageIds] = await Promise.all([
    links.some((token) => (token.meta as WikiLink).target)
      ? listFiles(publishedPrefix)
      : [],
    links.some((token) => (token.meta as WikiLink).embed)
      ? listFiles(imagePrefix)
      : [],
    embedPreviews(tokens),
  ]);
  for (const token of links) {
    const { embed, target, fragment, alias } = token.meta as WikiLink;
    if (embed) {
      const id =
        resolveId(target, pageId, ids) ?? resolveId(target, pageId, imageIds);
      if (!id) continue;
      const src = imageUrl(id);
      if (!src) continue;

      const size = alias?.match(/^([1-9]\d*)(?:x([1-9]\d*))?$/);
      token.tag = "img";
      token.attrs = [
        ["src", src],
        ["alt", size || alias === undefined ? posix.basename(target) : alias],
      ];
      if (size) token.attrSet("width", size[1]);
      if (size?.[2]) token.attrSet("height", size[2]);
      continue;
    }

    const note = /\.md$/i.test(target) ? target : `${target}.md`;
    const id = target ? resolveId(note, pageId, ids) : pageId;
    if (!id) continue;
    const path = target
      ? `/${id.slice(publishedPrefix.length, -3).split("/").map(encodeURIComponent).join("/")}`
      : "";
    token.tag = "a";
    token.nesting = 1;
    token.attrSet(
      "href",
      fragment ? `${path}#${encodeURIComponent(fragment.slice(1))}` : path,
    );
    token.content = alias ?? (target || fragment.slice(1));
  }

  for (const [index, token] of tokens.entries()) {
    if (token.type !== "heading_open") continue;
    const children = tokens[index + 1].children;
    if (children)
      token.attrSet("id", children.map((child) => child.content).join(""));
  }

  const text = tokens
    .map((token) => {
      if (token.type === "inline" && token.children) {
        return token.children
          .map((child) => {
            if (child.type === "softbreak" || child.type === "hardbreak")
              return " ";
            if (
              child.type === "text" ||
              child.type === "code_inline" ||
              child.type === "math_inline" ||
              child.type === "math_block" ||
              (child.type === "wiki_link" && !(child.meta as WikiLink).embed)
            )
              return child.content;
            return "";
          })
          .join("");
      }
      if (
        token.type === "fence" ||
        token.type === "code_block" ||
        token.type === "math_block"
      )
        return token.content;
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = [...text];
  const description =
    chars.length > 160 ? `${chars.slice(0, 159).join("")}…` : text;

  return {
    html: markdown.renderer.render(tokens, markdown.options, env),
    description,
  };
}
