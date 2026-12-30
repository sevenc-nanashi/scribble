<template>
  <article class="scribble-page">
    <header un-border-b="1 slate-200" un-mb="4" un-pb="2">
      <h1 un-text="3xl primary">
        <template
          v-for="(line, index) in data.segments.slice(
            0,
            data.segments.length - 1,
          )"
          :key="index"
        >
          {{ line }}
          <span un-text="slate-500/50"> / </span>
        </template>
        <span un-font="bold">
          {{ data.segments[data.segments.length - 1] }}
        </span>
      </h1>
      <p un-text="slate-500 xs">版：{{ data.revision }}</p>
    </header>

    <div class="markdown-body" v-html="data.html" />
    <div un-h="16" />
  </article>
</template>

<script setup lang="ts">
import "katex/dist/katex.min.css";
import { useData } from "vike-vue/useData";
import type { Data } from "./+data";

const data = useData<Data>();
</script>

<style scoped>
.scribble-page {
  max-width: 72ch;
  margin-left: auto;
  margin-right: auto;
}
.markdown-body {
  color: theme("colors.slate.900");
  overflow-wrap: anywhere;

  &:deep(*:not(:where(.katex, .katex *))) {
    margin-block: 0;
  }

  &:deep(* + *:not(:where(br, .katex, .katex *))) {
    margin-block-start: 0.85rem;
  }

  &:deep(.katex-display) {
    overflow-x: auto;
    padding-block: 0.2em;
  }

  &:deep(.footnotes-list) {
    list-style-type: decimal;
    font-size: 0.9em;
  }

  &:deep(h1),
  &:deep(h2),
  &:deep(h3),
  &:deep(h4),
  &:deep(h5),
  &:deep(h6) {
    color: theme("colors.slate.900");
    font-weight: 700;
    line-height: 1.35;
    margin-block-start: 1.75rem;
  }

  &:deep(h1) {
    @apply text-2xl;
  }

  &:deep(h2) {
    border-bottom: 1px solid theme("colors.slate.200");
    @apply text-xl;
    padding-bottom: 0.25rem;
  }

  &:deep(h3) {
    @apply text-lg;
    font-size: 1.2rem;
  }

  &:deep(a) {
    color: theme("colors.primary");
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }

  &:deep(blockquote) {
    background: theme("colors.slate.50");
    border: 1px solid theme("colors.slate.200");
    border-radius: 0.5rem;
    color: theme("colors.slate.600");
    padding: 0.8rem 1rem;
  }

  &:deep(ul),
  &:deep(ol) {
    padding-inline-start: 1.45rem;
    list-style: initial;
    line-height: 1.5;
  }

  &:deep(li + li) {
    margin-block-start: 0.25rem;
  }

  &:deep(code) {
    background: theme("colors.slate.100");
    border-radius: 0.25rem;
    color: theme("colors.slate.900");
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    font-size: 0.92em;
    padding: 0.12em 0.35em;
  }

  &:deep(pre) {
    background: theme("colors.slate.900");
    border-radius: 0.5rem;
    color: theme("colors.slate.200");
    line-height: 1.7;
    overflow-x: auto;
    padding: 1rem;
  }

  &:deep(pre code) {
    background: transparent;
    color: inherit;
    padding: 0;
  }

  &:deep(hr) {
    border: 0;
    border-top: 1px solid theme("colors.slate.200");
    margin-block: 1.75rem;
  }

  &:deep(table) {
    border-collapse: collapse;
    display: block;
    overflow-x: auto;
    width: 100%;
  }

  &:deep(th),
  &:deep(td) {
    border: 1px solid theme("colors.slate.200");
    padding: 0.45rem 0.65rem;
  }

  &:deep(th) {
    background: theme("colors.slate.50");
    font-weight: 700;
  }

  &:deep(a.link-preview) {
    display: inline-flex;
    vertical-align: middle;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    width: 100%;
    border: 1px solid theme("colors.slate.200");
    border-radius: 0.5rem;
    color: inherit;
    text-decoration: none;
    overflow: hidden;
  }

  &:deep(.link-preview:is(:hover, :focus-visible)) {
    border-color: theme("colors.primary");
  }

  &:deep(.link-preview > span) {
    min-width: 0;
    padding: 0.85rem 1rem;
    display: grid;
    gap: 0.3rem;
    font-size: 0.875rem;
    color: theme("colors.slate.600");
  }

  &:deep(.link-preview > span > *) {
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &:deep(.link-preview strong) {
    color: theme("colors.slate.900");
    font-size: 1rem;
  }

  &:deep(.link-preview > img) {
    margin: 0;
    width: 32%;
    flex: none;
    contain: size;
    align-self: stretch;
    object-fit: cover;
    border-radius: 0;
  }

  &:deep(iframe) {
    aspect-ratio: 16 / 9;
    border: 0;
    border-radius: 0.5rem;
    vertical-align: middle;
    width: 100%;
  }

  &:deep(img) {
    border-radius: 0.5rem;
    max-width: 100%;
  }
}
</style>
