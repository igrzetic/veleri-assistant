import { createRoot } from "react-dom/client";
import { createElement } from "react";
import styles from "./viewer.css?inline";
import Viewer from "./DocumentViewer";

export function documentUrl(doc) {
  if (!doc.file) return doc.url;
  const source = /\.pdf$/i.test(doc.name)
    ? doc.file.slice(0, doc.file.size, "application/pdf")
    : doc.file;
  return URL.createObjectURL(source);
}

export function previewDocument(doc, dark) {
  const popup = window.open("", "_blank");
  if (!popup) return null;
  const page = popup.document;
  page.title = doc.name;
  const style = page.createElement("style");
  style.textContent = styles;
  page.head.append(style);
  page.body.style.margin = "0";
  page.body.style.colorScheme = dark ? "dark" : "light";
  const root = createRoot(page.body);
  const url = documentUrl(doc);
  popup.addEventListener("pagehide", () => {
    root.unmount();
    if (doc.file) URL.revokeObjectURL(url);
  }, { once: true });
  root.render(createElement(Viewer, { doc, url, close: () => popup.close() }));
  return popup;
}
