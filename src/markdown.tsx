import { useStrings } from "./i18n";
import { Fragment, memo } from "react";
import type { ReactNode } from "react";
import { lexer } from "marked";
import type { MarkedToken, Token, Tokens } from "marked";

const headings = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;
const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

// Only produce React text and known elements. Model output must never open a
// URL, fetch an image, or inject HTML into Steam's shared UI.
function render(tokens: Token[], image: string, depth = 0): ReactNode {
  if (depth > 32) return tokens.map(t => t.raw).join("");
  const children = (items: Token[]) => render(items, image, depth + 1);
  const cells = (row: Tokens.TableCell[]) => row.map((cell, i) => {
    const Cell = cell.header ? "th" : "td";
    return <Cell key={i} style={{ textAlign: cell.align || "left" }}>{children(cell.tokens)}</Cell>;
  });
  return tokens.map((item, i) => {
    // The stock lexer has no extensions.
    const t = item as MarkedToken;
    switch (t.type) {
      case "space": case "def": return null;
      case "text": return t.tokens ? <Fragment key={i}>{children(t.tokens)}</Fragment>
        : t.text.replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => entities[name]);
      case "escape": return t.text;
      case "html": return <span className="mdRaw" key={i}>{t.raw}</span>;
      case "br": return <br key={i} />;
      case "hr": return <hr key={i} />;
      case "paragraph": return <p key={i}>{children(t.tokens)}</p>;
      case "heading": {
        const Heading = headings[t.depth - 1];
        return <Heading key={i}>{children(t.tokens)}</Heading>;
      }
      case "strong": case "em": case "del": case "blockquote": {
        const Tag = t.type;
        return <Tag key={i}>{children(t.tokens)}</Tag>;
      }
      case "codespan": return <code key={i}>{t.text}</code>;
      case "code": return <pre key={i}>{t.lang && <small>{t.lang.split(/\s/)[0]}</small>}<code>{t.text}</code></pre>;
      case "list": return t.ordered
        ? <ol key={i} start={t.start === "" ? 1 : t.start}>{children(t.items)}</ol>
        : <ul key={i}>{children(t.items)}</ul>;
      case "list_item": return <li key={i} className={t.task ? "task" : undefined}>{children(t.tokens)}</li>;
      case "checkbox": return <span key={i}>{t.checked ? "☑ " : "☐ "}</span>;
      case "table": return <table key={i}>
        <thead><tr>{cells(t.header)}</tr></thead>
        <tbody>{t.rows.map((row, j) => <tr key={j}>{cells(row)}</tr>)}</tbody>
      </table>;
      case "link": return <span key={i} className="mdLink">{children(t.tokens)}
        {!t.autolink && t.href && t.href !== t.text && <small> ({t.href})</small>}</span>;
      case "image": return <span key={i}>[{image}{t.text && " · " + t.text}]</span>;
      default: return item.raw;
    }
  });
}

// Refreshes and draft edits should only reparse a message when its text changes.
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  const { t } = useStrings();
  try {
    return <div className="md">{render(lexer(text, { gfm: true, breaks: true }), t("Image"))}</div>;
  } catch {
    return <div className="mdRaw">{text}</div>;
  }
});
