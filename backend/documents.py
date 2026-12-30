from io import BytesIO
from xml.etree import ElementTree
from zipfile import ZipFile
import subprocess
from pathlib import Path

import pymupdf

DOCUMENTS_DIR = Path(__file__).parent / "documents"


MAX_TEXT = 100_000


def extract_upload(name: str, data: bytes) -> str:
    suffix = Path(name).suffix.lower()
    if suffix == ".pdf":
        if b"%PDF-" not in data[:1024]:
            raise ValueError()
        text = extract_pdf(data)
    elif suffix == ".docx":
        with ZipFile(BytesIO(data)) as archive:
            xml = archive.getinfo("word/document.xml")
            if xml.file_size > 8 * 1024 * 1024:
                raise ValueError()
            root = ElementTree.fromstring(archive.read(xml))
        text = "\n".join(
            "".join(t.text or "" for t in paragraph.findall(".//{*}t"))
            for paragraph in root.findall(".//{*}p")
        )
    elif suffix in {".txt", ".md", ".csv", ".json"}:
        text = data.decode("utf-8-sig")
        if "\x00" in text:
            raise ValueError()
    else:
        raise ValueError()
    if not any(line.strip() and not line.startswith("[Page ") for line in text.splitlines()):
        raise ValueError()
    return text.strip()


def extract_pdf(file_path: Path | bytes) -> str:
    pages = []

    upload = isinstance(file_path, bytes)
    pdf = pymupdf.open(stream=file_path, filetype="pdf") if upload else pymupdf.open(file_path)
    with pdf as document:
        if upload and (not document.is_pdf or document.needs_pass or len(document) > 200):
            raise ValueError()
        for number, page in enumerate(document.pages(), start=1):
            raw_text = page.get_text("text", sort=True)
            if not isinstance(raw_text, str):
                raise TypeError(
                    f"Expected text on page {number} of PDF")
            text = raw_text.strip()

            if not text:
                if upload and page.rect.get_area() * (300 / 72) ** 2 > 20_000_000:
                    raise ValueError()
                image = page.get_pixmap(dpi=300).tobytes("png")

                result = subprocess.run(
                    ["tesseract", "stdin", "stdout", "-l", "hrv"],
                    input=image,
                    capture_output=True,
                    check=True,
                    timeout=30,
                )

                text = result.stdout.decode("utf-8").strip()

            if upload and sum(map(len, pages)) + len(text) > MAX_TEXT:
                raise ValueError()
            pages.append(f"[Page {number}]\n{text}")

    return "\n\n".join(pages)


def prepare_documents() -> None:
    for file_path in sorted(DOCUMENTS_DIR.glob("*.pdf")):
        print(f"Processing {file_path.name}...")

        text = extract_pdf(file_path)
        output_path = file_path.with_suffix(".txt")

        output_path.write_text(text, encoding="utf-8")

        print(f"Saved {output_path.name} ({len(text)} characters)")


if __name__ == "__main__":
    prepare_documents()
