import { useEffect, useState } from "react";
import { Download, ExternalLink, X } from "lucide-react";

async function renderWord(frame, file, onError) {
  try {
    const { renderAsync } = await import("docx-preview");
    const page = frame.contentDocument;
    if (!page) return;
    await renderAsync(file, page.body, page.head, {
      useBase64URL: true, renderAltChunks: false,
    });
  } catch {
    onError();
  }
}

export default function Viewer({ doc, url, close, openTab }) {
  const [failed, setFailed] = useState(false);
  const ext = doc.name.split(".").pop().toLowerCase();
  const [text, setText] = useState(doc.text);
  useEffect(() => {
    if (doc.file && ext !== "pdf" && ext !== "docx") {
      doc.file.text().then(setText).catch(() => setFailed(true));
    }
  }, [doc.file, ext]);
  return (
    <div className="document-viewer">
      <header>
        <strong title={doc.name}>{doc.name}</strong>
        {openTab && <button type="button" onClick={openTab} aria-label="Open in new tab" title="Open in new tab">
          <ExternalLink size={17} /><span>Open in new tab</span>
        </button>}
        {url && <a href={doc.url ? `${doc.url}?download=true` : url} download={doc.name} aria-label="Download" title="Download"><Download size={17} /><span>Download</span></a>}
        <button onClick={close} aria-label="Close preview"><X size={20} /></button>
      </header>
      {!url && <small>Only extracted text was saved for this older attachment.</small>}
      {failed && <small>Preview unavailable. Showing extracted text.</small>}
      {url && ext === "pdf" ? (
        <iframe title={doc.name} src={url} />
      ) : url && ext === "docx" && !failed ? (
        <iframe title={doc.name} sandbox="allow-same-origin"
          srcDoc={'<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data: blob:"><body></body>'}
          onLoad={(event) => renderWord(event.currentTarget, doc.file, () => setFailed(true))} />
      ) : <pre>{text}</pre>}
    </div>
  );
}

