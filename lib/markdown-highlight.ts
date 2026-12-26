import rehypeHighlight, { type Options as RehypeHighlightOptions } from "rehype-highlight";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import css from "highlight.js/lib/languages/css";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const HIGHLIGHT_LANGUAGES = {
  bash,
  c,
  cpp,
  css,
  go,
  java,
  javascript,
  json,
  markdown,
  plaintext,
  python,
  sql,
  typescript,
  xml,
  yaml,
};

const HIGHLIGHT_ALIASES = {
  bash: ["sh", "shell"],
  cpp: ["c++"],
  javascript: ["js"],
  markdown: ["md"],
  plaintext: ["text", "txt"],
  python: ["py"],
  typescript: ["ts"],
  xml: ["html"],
  yaml: ["yml"],
};

export const SUPPORTED_HIGHLIGHT_TAGS: ReadonlySet<string> = new Set(
  [...Object.keys(HIGHLIGHT_LANGUAGES), ...Object.values(HIGHLIGHT_ALIASES).flat()].map((tag) =>
    tag.toLowerCase()
  )
);

const rehypeHighlightOptions = {
  detect: false,
  languages: HIGHLIGHT_LANGUAGES,
  aliases: HIGHLIGHT_ALIASES,
} satisfies RehypeHighlightOptions;

const sharedHighlightTransform = rehypeHighlight(rehypeHighlightOptions);

export function sharedRehypeHighlight() {
  return sharedHighlightTransform;
}
