from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException

try:
    from . import main
except ImportError:
    import main


class ConversationDocumentsTest(TestCase):
    def test_followup_reads_saved_text_until_explicit_deletion(self):
        chat, other = uuid4(), uuid4()
        doc = main.Attachment(name="example.txt", text="Persistent content")
        with TemporaryDirectory() as directory, patch.object(
            main.conversation_documents, "DATABASE", Path(directory) / "documents.sqlite3"
        ), patch.object(main, "ask_model") as model:
            main.save_documents(chat, [doc])
            main.save_documents(other, [doc])
            followup = main.Question(question="Summarize", chat_id=chat, document_names=[doc.name])
            main.chat(followup)
            self.assertEqual(model.call_args.args[2], [doc.model_dump()])
            main.delete_documents(chat, doc.name)
            with self.assertRaises(HTTPException) as missing:
                main.chat(followup)
            self.assertEqual(missing.exception.status_code, 409)
            self.assertEqual(main.conversation_documents.read(other, [doc.name]), [doc.model_dump()])
            main.delete_documents(other)
            with self.assertRaises(KeyError):
                main.conversation_documents.read(other, [doc.name])
