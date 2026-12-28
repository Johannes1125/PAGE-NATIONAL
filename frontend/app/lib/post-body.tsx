import { createElement, type ReactNode } from "react";

const bodyElements = new Set([
  "b", "blockquote", "br", "code", "dd", "div", "dl", "dt", "em", "h2", "h3", "h4",
  "h5", "h6", "hr", "i", "li", "ol", "p", "pre", "s", "strike", "strong", "sub", "sup", "u", "ul",
]);
const omittedElements = new Set(["iframe", "object", "script", "style", "svg", "template"]);

export function externalUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function renderPostBody(html: string): ReactNode {
  // Parse in an inert template and rebuild the editor's formatting without its attributes.
  const template = document.createElement("template");
  template.innerHTML = html;

  function renderNode(node: ChildNode, index: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element)) return null;

    const tag = node.localName;
    if (omittedElements.has(tag)) return null;

    const children = Array.from(node.childNodes, renderNode);
    if (tag === "a") {
      const href = externalUrl(node.getAttribute("href"));
      if (href) {
        return <a key={index} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
      }
    }
    if (tag === "img") {
      const href = externalUrl(node.getAttribute("src"));
      if (href) {
        return (
          <a key={index} href={href} target="_blank" rel="noopener noreferrer">
            {node.getAttribute("alt") || "Open inline image"}
          </a>
        );
      }
    }
    if (!bodyElements.has(tag)) return children;
    if (tag === "br" || tag === "hr") return createElement(tag, { key: index });
    return createElement(tag === "strike" ? "s" : tag, { key: index }, children);
  }

  if (!template.content.textContent?.trim() && !template.content.querySelector("img")) return null;
  return Array.from(template.content.childNodes, renderNode);
}
