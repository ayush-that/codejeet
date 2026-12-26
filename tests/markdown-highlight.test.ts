import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import { describe, it } from "node:test";
import { sharedRehypeHighlight, SUPPORTED_HIGHLIGHT_TAGS } from "../lib/markdown-highlight";
import { FIRST_SYSTEM_DESIGN_SLUG } from "../lib/system-design/first-slug";
import { SYSTEM_DESIGN_CHAPTERS } from "../lib/system-design/generated";

function collectMarkdownFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectMarkdownFiles(entryPath);
    return /\.mdx?$/.test(entry.name) ? [entryPath] : [];
  });
}

function renderMarkdown(source: string): string {
  return renderToStaticMarkup(
    createElement(ReactMarkdown, { rehypePlugins: [sharedRehypeHighlight] }, source)
  );
}

describe("scoped markdown highlighting", () => {
  it("highlights every language tag used in content and the expected shared languages", () => {
    const samples = {
      python: "```python\ndef solve():\n    return 1\n```",
      javascript: "```javascript\nconst answer = 1;\n```",
      typescript: "```typescript\nconst answer: number = 1;\n```",
      java: "```java\nclass Solution {}\n```",
      cpp: "```cpp\nint main() { return 0; }\n```",
      sql: "```sql\nselect * from problems;\n```",
      bash: "```bash\necho hello\n```",
      json: '```json\n{"answer": 1}\n```',
      markdown: "```markdown\n# Title\n```",
    };

    for (const [language, source] of Object.entries(samples)) {
      const html = renderMarkdown(source);
      assert.ok(html.includes(`language-${language}`), language);
      assert.ok(html.includes('class="hljs-'), language);
    }
  });

  it("resolves common aliases through the registered grammars", () => {
    const samples = {
      py: "def x():\n    pass",
      js: "const x = 1;",
      ts: "const x: number = 1;",
      "c++": "int main() { return 0; }",
      sh: "echo hello",
      shell: "echo hello",
      md: "# Title",
      html: "<div>x</div>",
      yml: "key: value",
    };

    for (const [alias, code] of Object.entries(samples)) {
      const html = renderMarkdown(`\`\`\`${alias}\n${code}\n\`\`\``);
      assert.ok(html.includes(`hljs language-${alias}`), alias);
      assert.ok(html.includes('<span class="hljs-'), alias);
    }
  });

  it("supports every fenced language tag used in markdown content", () => {
    const files = ["content", "public/system-design"].flatMap((directory) =>
      collectMarkdownFiles(directory)
    );
    const tags = new Set<string>();

    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/^```([a-zA-Z0-9_+-]+)/gm)) {
        const tag = match[1].toLowerCase();
        if (tag !== "mermaid") tags.add(tag);
      }
    }

    assert.ok(files.length > 0);
    assert.ok(tags.size > 0);
    assert.deepEqual(
      [...tags].filter((tag) => !SUPPORTED_HIGHLIGHT_TAGS.has(tag)),
      []
    );
  });

  it("does not auto-detect unlabeled code blocks", () => {
    const html = renderMarkdown("```\nconst answer = 1;\n```");

    assert.ok(!html.includes("language-javascript"));
    assert.ok(!html.includes("hljs-keyword"));
  });

  it("uses the first system design chapter for the index redirect", () => {
    assert.equal(FIRST_SYSTEM_DESIGN_SLUG, SYSTEM_DESIGN_CHAPTERS[0].slug);
  });
});
