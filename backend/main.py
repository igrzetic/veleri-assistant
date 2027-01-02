from typing import Literal, Annotated
from uuid import UUID
import os
import subprocess
import sqlite3
from threading import Lock
from time import monotonic

from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile
from zlib import error as ZlibError

import requests
from starlette.concurrency import run_in_threadpool
from fastapi import FastAPI, HTTPException, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

if __package__:
    from . import conversation_documents
    from .documents import MAX_TEXT, extract_upload
    from .usage import account_usage, daily_usage
    from .chatbot import ACCOUNT_ID, API_TOKEN, MODEL, MODELS, PDFS, DailyLimitReached, MissingAnswer, ask_model, model_control
else:
    import conversation_documents
    from documents import MAX_TEXT, extract_upload
    from usage import account_usage, daily_usage
    from chatbot import ACCOUNT_ID, API_TOKEN, MODEL, MODELS, PDFS, DailyLimitReached, MissingAnswer, ask_model, model_control


app = FastAPI(title="VELERI Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"]
)


class Attachment(BaseModel):
    name: str = Field(min_length=1, max_length=255, pattern=r"^[^/\\\r\n]+$")
    text: str = Field(min_length=1, max_length=MAX_TEXT)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    chat_id: UUID | None = None
    document_names: list[str] = Field(default_factory=list, max_length=5)
    question: str = Field(min_length=1, max_length=4000)
    model: str = MODEL
    level: Literal["low", "medium", "high"] | None = None
    use_project_documents: bool = True
    history: list[HistoryMessage] = Field(default_factory=list, max_length=8)
    attachments: list[Attachment] = Field(default_factory=list, max_length=5)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, error):
    return JSONResponse(status_code=422, content={
        "detail": "Check the question (1–4000 characters) and attached documents."
    })


@app.post("/upload")
async def upload(request: Request, name: str = Query(min_length=1, max_length=255, pattern=r"^[^/\\\r\n]+$")):
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 10 * 1024 * 1024:
            raise HTTPException(413, "Maximum file size is 10 MB.")
        data.extend(chunk)
    try:
        text = await run_in_threadpool(extract_upload, name, bytes(data))
    except (ValueError, RuntimeError, OSError, KeyError, BadZipFile, ParseError,
            ZlibError, subprocess.SubprocessError) as error:
        raise HTTPException(422, "Cannot read document. Check format, protection and size (200 PDF pages, 100,000 characters).") from error
    if len(text) > MAX_TEXT:
        raise HTTPException(413, "Maximum document length is 100,000 characters.")
    return Attachment(name=name, text=text)


_health_lock = Lock()
_cloudflare_status = "Checking"
_next_check = 0.0


def check_cloudflare() -> str:
    global _cloudflare_status, _next_check
    with _health_lock:
        if monotonic() < _next_check:
            return _cloudflare_status
        try:
            response = requests.get(
                f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/models/search",
                headers={"Authorization": f"Bearer {API_TOKEN}"},
                params={"per_page": 1},
                timeout=(2, 3),
            )
            if response.status_code == 429:
                status = "Rate limited"
            elif response.status_code == 403:
                status = "Restricted"
            elif response.status_code == 401:
                status = "Unauthorized"
            elif response.ok and response.json().get("success"):
                status = "Connected"
            else:
                status = "Unavailable"
        except requests.Timeout:
            status = "Timeout"
        except (requests.RequestException, ValueError, AttributeError):
            status = "Unavailable"
        _cloudflare_status = status
        _next_check = monotonic() + (60 if status == "Rate limited" else 25)
        return status


@app.get("/health")
def health():
    try:
        daily_usage(ACCOUNT_ID)
        database = "Ready"
    except sqlite3.Error:
        database = "Unavailable"
    return {"backend": "Online", "cloudflare": check_cloudflare(), "database": database}


@app.get("/usage")
def usage():
    return account_usage(ACCOUNT_ID, os.getenv("CLOUDFLARE_ANALYTICS_TOKEN") or API_TOKEN)


@app.put("/conversations/{chat_id}/documents")
def save_documents(chat_id: UUID, documents: Annotated[list[Attachment], Field(max_length=5)]):
    if sum(len(doc.text) for doc in documents) > MAX_TEXT:
        raise HTTPException(413, "Attachments exceed 100,000 characters in total.")
    conversation_documents.save(chat_id, documents)
    return {"saved": len(documents)}


@app.delete("/conversations/{chat_id}/documents", status_code=204)
def delete_documents(chat_id: UUID, name: str | None = None):
    conversation_documents.remove(chat_id, name)


@app.get("/models")
def list_models():
    return {
        "models": MODELS,
        "controls": {model: model_control(model) for model in MODELS.values()},
        "default": MODEL,
        "documents": list(PDFS)
    }


@app.get("/documents/{document_id}")
def project_document(document_id: str, download: bool = False):
    path = PDFS.get(document_id)
    if path is None or path.is_symlink() or not path.is_file():
        raise HTTPException(404, "Document unavailable.")
    return FileResponse(
        path, media_type="application/pdf", filename=path.name,
        content_disposition_type="attachment" if download else "inline",
    )


@app.post("/chat")
def chat(body: Question):

    if body.model not in MODELS.values():
        raise HTTPException(
            status_code=400,
            detail="Unsupported model."
        )

    try:
        documents = [doc.model_dump() for doc in body.attachments]
        if body.document_names:
            if not body.chat_id or documents:
                raise HTTPException(422, "Invalid conversation document reference.")
            try:
                documents = conversation_documents.read(body.chat_id, body.document_names)
            except KeyError as error:
                raise HTTPException(409, "Conversation documents need syncing.") from error
        if sum(len(doc["text"]) for doc in documents) > MAX_TEXT:
            raise HTTPException(413, "Attachments exceed 100,000 characters in total.")
        return ask_model(
            body.question, body.model,
            documents,
            [message.model_dump() for message in body.history],
            level=body.level,
            use_project_documents=body.use_project_documents,
        )

    except requests.Timeout as error:
        raise HTTPException(
            status_code=504,
            detail="Model request timed out."
        ) from error

    except DailyLimitReached as error:
        raise HTTPException(429, {
            "code": "daily_limit",
            "usage": {**daily_usage(ACCOUNT_ID), "source": "local"},
        }) from error

    except requests.HTTPError as error:
        status = (
            error.response.status_code
            if error.response is not None
            else 502
        )

        if status == 429:
            raise HTTPException(429, "Cloudflare is busy or temporarily limiting requests. Try again later.") from error
        if status in (401, 403):
            detail = "Cloudflare denied access. Check the backend credentials and permissions."
        elif status == 400:
            detail = "Cloudflare rejected the model request. Try a different model."
        else:
            detail = "Cloudflare service unavailable. Try again later."
        raise HTTPException(502, detail) from error

    except requests.RequestException as error:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Cloudflare."
        ) from error

    except MissingAnswer as error:
        raise HTTPException(502, str(error)) from error

    except (ValueError, KeyError, TypeError, IndexError) as error:
        raise HTTPException(
            status_code=502,
            detail="Invalid model response."
        ) from error

    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
        raise HTTPException(
            status_code=500,
            detail="Document processing failed.",
        ) from error
