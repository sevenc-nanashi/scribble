import { env } from "cloudflare:workers";
import * as v from "valibot";

export const publishedPrefix = "scribble/";
export const imagePrefix = "画像/";

const fileSchema = v.object({
  _rev: v.string(),
  children: v.array(v.string()),
  path: v.string(),
  deleted: v.optional(v.boolean()),
});
const listingSchema = v.object({ rows: v.array(v.object({ id: v.string() })) });
const chunksSchema = v.object({
  results: v.array(
    v.object({
      id: v.string(),
      docs: v.tuple([v.object({ ok: v.object({ data: v.string() }) })]),
    }),
  ),
});

function syncFetch(path: string, body?: object) {
  return fetch(`${env.SYNC_ROOT}/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Basic ${btoa(`${env.SYNC_USER}:${env.SYNC_PASS}`)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

export async function getFile(id: string) {
  const response = await syncFetch(encodeURIComponent(id));
  if (!response.ok) return;
  const file = v.parse(fileSchema, await response.json());
  if (!file.deleted) return file;
}

export async function listFiles(prefix: string) {
  const query = new URLSearchParams({
    startkey: JSON.stringify(prefix),
    endkey: JSON.stringify(`${prefix}\ufff0`),
  });
  const response = await syncFetch(`_all_docs?${query}`);
  if (!response.ok) throw new Error("Failed to list published files");
  const listing = v.parse(listingSchema, await response.json());
  return listing.rows.map(({ id }) => id).filter((id) => id.startsWith(prefix));
}

export async function getChunks(ids: string[]) {
  if (ids.length === 0) return [];
  const response = await syncFetch("_bulk_get", {
    docs: Array.from(new Set(ids), (id) => ({ id })),
  });
  if (!response.ok) throw new Error("Failed to fetch file chunks");
  const { results } = v.parse(chunksSchema, await response.json());
  const chunks = new Map(results.map(({ id, docs }) => [id, docs[0].ok.data]));
  return ids.map((id) => {
    const chunk = chunks.get(id);
    if (chunk === undefined) throw new Error(`Missing file chunk: ${id}`);
    return chunk;
  });
}
