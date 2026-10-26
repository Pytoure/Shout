import DOMPurify from "dompurify";

const OPTIONS = {
  ALLOWED_TAGS: ["p", "br", "strong", "b", "em", "i", "s", "u", "ul", "ol", "li", "blockquote", "span", "h1", "h2", "h3"],
  ALLOWED_ATTR: ["style"],
};

// Seul l'alignement du texte est conservé dans les styles inline.
DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
  if (data.attrName === "style") {
    const match = /text-align:\s*(left|center|right|justify)/.exec(data.attrValue || "");
    data.attrValue = match ? `text-align: ${match[1]}` : "";
    if (!match) data.keepAttr = false;
  }
});

export const sanitizeHtml = (html = "") => DOMPurify.sanitize(html, OPTIONS);

export const htmlToText = (html = "") => {
  const div = document.createElement("div");
  div.innerHTML = sanitizeHtml(html);
  return (div.textContent || "").replace(/\s+/g, " ").trim();
};
