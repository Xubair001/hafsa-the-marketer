import type { Block } from "./pages";

/**
 * Turns the owner's plain text into page blocks:
 * "## Title" is a heading, lines starting "- " form a list, and blank lines separate paragraphs.
 */
export function parseBody(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    let items: string[] = [];
    const flush = () => {
      if (items.length) blocks.push({ type: "list", items });
      items = [];
    };
    for (const line of lines) {
      if (line.startsWith("## ")) {
        flush();
        blocks.push({ type: "heading", text: line.slice(3).trim() });
      } else if (line.startsWith("- ")) {
        items.push(line.slice(2).trim());
      } else {
        flush();
        blocks.push({ type: "paragraph", text: line });
      }
    }
    flush();
  }
  return blocks;
}

/** The inverse, for showing built-in text in the editor as a starting point. */
export function blocksToBody(blocks: Block[]): string {
  return blocks
    .map((block) => {
      if (block.type === "heading") return `## ${block.text}`;
      if (block.type === "list") return block.items.map((item) => `- ${item}`).join("\n");
      return block.text;
    })
    .join("\n\n");
}
