"""Persistent text used as context for a single local conversation."""
import sqlite3
from contextlib import contextmanager, closing
from pathlib import Path

DATABASE = Path(__file__).with_name("conversation_documents.sqlite3")


@contextmanager
def connection():
    with closing(sqlite3.connect(DATABASE)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS documents (
            chat_id TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL,
            PRIMARY KEY (chat_id, name))""")
        yield db


def save(chat_id, documents):
    with connection() as db:
        db.executemany("INSERT OR REPLACE INTO documents VALUES (?, ?, ?)",
                       ((str(chat_id), doc.name, doc.text) for doc in documents))


def read(chat_id, names):
    with connection() as db:
        documents = []
        for name in names:
            row = db.execute("SELECT text FROM documents WHERE chat_id=? AND name=?",
                             (str(chat_id), name)).fetchone()
            if row is None:
                raise KeyError(name)
            documents.append({"name": name, "text": row[0]})
        return documents


def remove(chat_id, name=None):
    with connection() as db:
        if name is None:
            db.execute("DELETE FROM documents WHERE chat_id=?", (str(chat_id),))
        else:
            db.execute("DELETE FROM documents WHERE chat_id=? AND name=?", (str(chat_id), name))
