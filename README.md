# VELERI Assistant

A multilingual AI-powered chatbot that combines cloud-based language
models with local document processing, OCR and function calling.

VELERI Assistant helps users explore academic regulations, understand
study programme requirements, analyse uploaded documents and engage
in general conversations through a unified chat interface.

Built with React, FastAPI and Cloudflare Workers AI.

> [!NOTE]
> This is an independent academic and portfolio project developed
> for educational purposes. It is not an official service of the
> Polytechnic of Rijeka.

## Preview

### Chat Interface

![Chat interface](docs/screenshots/chat-interface.png)

<!-- ### Document Analysis -->

<!-- ![Document analysis](docs/screenshots/document-analysis.png) -->

### Document Viewer

![Document viewer](docs/screenshots/document-viewer.png)

### Dark Mode

![Dark mode](docs/screenshots/dark-mode.png)

## Features

### AI Chat

- Multilingual conversations
- Automatic response language matching
- Multiple AI model selection
- Model-specific reasoning and response detail controls
- Context-aware follow-up questions
- Markdown response rendering
- Conversation history and search
- Persistent local conversations
- New chat and conversation deletion

### Document Processing

- Multiple file uploads
- PDF text extraction
- OCR for scanned PDF documents
- DOCX text extraction
- Plain text and structured file support
- Document previews and downloads
- Document-based question answering
- Source references and page citations
- Relevant page selection for long uploaded PDFs
- Cached extraction of project documents

### Usage Monitoring

- Input and output token tracking
- Total token consumption
- Cloudflare neuron consumption
- Response time measurement
- API request counting
- Daily usage monitoring
- Daily quota reset information
- Local usage tracking with SQLite
- Cloudflare Analytics integration

### User Interface

- Light and dark themes
- Responsive layout
- Resizable desktop sidebar and slide-out mobile drawer
- Settings for automatic sentence capitalization and a choice of gradient or interactive dot-grid wallpaper
- Copy actions for questions and answers, with per-answer metrics under **Response details**
- Searchable conversation history
- Integrated document viewer
- Animated interface transitions
- Backend, database and Cloudflare health indicators

## Technology Stack

| Category             | Technology            |
| -------------------- | --------------------- |
| Frontend             | React, JavaScript     |
| Build Tool           | Vite                  |
| Styling              | CSS                   |
| Icons                | Lucide React          |
| Animations           | GSAP                  |
| Markdown             | React Markdown        |
| Document Preview     | DOCX Preview          |
| Backend              | Python, FastAPI       |
| Server               | Uvicorn               |
| AI Inference         | Cloudflare Workers AI |
| PDF Processing       | PyMuPDF               |
| OCR                  | Tesseract             |
| Usage Storage        | SQLite                |
| Conversation Storage | IndexedDB             |
| User Preferences     | Local Storage         |
| Configuration        | Python Dotenv         |
| Validation           | Pydantic              |
| HTTP Requests        | Requests              |

## Architecture

The application consists of a React frontend, a FastAPI backend,
local document processing tools and Cloudflare Workers AI.

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[FastAPI Backend]
    B --> D[(IndexedDB)]
    B --> E[Local Storage]
    C --> F[Cloudflare Workers AI]
    C --> G[Document Processing]
    C --> H[(SQLite)]
    C --> I[Cloudflare Analytics]
    G --> J[PyMuPDF]
    G --> K[Tesseract OCR]
    G --> L[DOCX and Text Extraction]
```

The frontend communicates exclusively with the backend for AI
inference. Cloudflare credentials remain on the server.

Document extraction is performed locally by the backend.
Extracted content is sent to Cloudflare when required for inference.

## How It Works

### General Conversations

For general knowledge questions, programming assistance and casual
conversations, the selected language model can respond directly.

The backend includes recent conversation history to provide
context for follow-up questions.

### Project Documents

The application supports predefined academic PDF documents stored
in the backend.

The language model uses function calling to determine whether
additional document information is required.

1. The user submits a question.
2. The backend sends the question and available tool definitions
   to the selected model.
3. The model determines whether document access is required.
4. The backend executes the requested document-reading tool.
5. Text is extracted using PyMuPDF or Tesseract OCR.
6. The extracted evidence is provided to the model.
7. The model generates the final response.

Previously extracted project documents are cached to reduce
repeated processing.

A typical document-based request requires two AI inference calls,
while a general conversation may require only one.

### Uploaded Documents

Users can attach their own documents directly through the chat
interface.

The backend validates the uploaded file and extracts its text.
The extracted content is returned to the frontend and included
in subsequent chat requests while the attachment remains active.

For long PDF documents, the backend can select relevant pages
based on the user's question to reduce unnecessary context.

Uploaded documents take priority over predefined project documents.

### Supported File Formats

| Format      | Processing Method      |
| ----------- | ---------------------- |
| PDF         | PyMuPDF                |
| Scanned PDF | Tesseract OCR          |
| DOCX        | ZIP and XML extraction |
| TXT         | UTF-8 text decoding    |
| Markdown    | UTF-8 text decoding    |
| CSV         | UTF-8 text decoding    |
| JSON        | UTF-8 text decoding    |

### Upload Limits

| Resource                        |               Limit |
| ------------------------------- | ------------------: |
| Maximum file size               |               10 MB |
| Maximum attachments             |                   5 |
| Maximum PDF pages               |                 200 |
| Maximum combined extracted text |  100,000 characters |
| Maximum question length         |    4,000 characters |
| Conversation context            | 8 previous messages |
| Maximum context message length  |    2,000 characters |

## AI Models

The available models are configured through backend environment
variables.

The example configuration includes the following models.

| Model        | Provider | Model ID                                  |
| ------------ | -------- | ----------------------------------------- |
| GPT-OSS 20B  | OpenAI   | `@cf/openai/gpt-oss-20b`                  |
| GPT-OSS 120B | OpenAI   | `@cf/openai/gpt-oss-120b`                 |
| Llama 3.1 8B | Meta     | `@cf/meta/llama-3.1-8b-instruct-fp8-fast` |

Models can be switched directly from the chat interface.

GPT-OSS models expose reasoning effort controls, while other
configured models use response detail controls.

Additional compatible models can be configured through the
backend environment configuration.

Model availability and supported capabilities depend on
Cloudflare Workers AI.

## Project Structure

```text
veleri-assistant/
├── backend/
│   ├── documents/
│   ├── .env.example
│   ├── chatbot.py
│   ├── documents.py
│   ├── main.py
│   ├── prompt.txt
│   ├── requirements.txt
│   ├── test_usage.py
│   └── usage.py
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── DocumentViewer.jsx
│   │   ├── HealthStatus.jsx
│   │   ├── ModelPicker.jsx
│   │   ├── Picker.jsx
│   │   ├── SidebarResize.jsx
│   │   ├── history.js
│   │   ├── motion.js
│   │   ├── previewDocument.js
│   │   ├── viewer.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── docs/
│   └── screenshots/
│
├── .gitignore
├── pyrightconfig.json
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.13 (development version used)
- Node.js compatible with Vite 8
- npm
- Cloudflare account with Workers AI access
- Tesseract OCR with Croatian language data

### 1. Clone the Repository

```bash
git clone https://github.com/igrzetic/veleri-assistant.git
cd veleri-assistant
```

### 2. Install Tesseract OCR

On macOS using Homebrew:

```bash
brew install tesseract tesseract-lang
```

Verify the installation:

```bash
tesseract --version
tesseract --list-langs
```

Ensure that `hrv` is available for Croatian OCR.

### 3. Set Up the Backend

```bash
cd backend

python3 -m venv .venv

source .venv/bin/activate

python -m pip install -r requirements.txt
```

Create the environment configuration:

```bash
cp .env.example .env
```

### 4. Configure Environment Variables

Open `backend/.env` and provide your Cloudflare credentials.

```env
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token

CLOUDFLARE_MODEL=@cf/meta/llama-3.1-8b-instruct-fp8-fast

CLOUDFLARE_MODELS='{"GPT-OSS 20B":"@cf/openai/gpt-oss-20b","GPT-OSS 120B":"@cf/openai/gpt-oss-120b","Llama 3.1 8B":"@cf/meta/llama-3.1-8b-instruct-fp8-fast"}'

CLOUDFLARE_ANALYTICS_TOKEN=
```

| Variable                     | Description                                           |
| ---------------------------- | ----------------------------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID`      | Cloudflare account identifier                         |
| `CLOUDFLARE_API_TOKEN`       | Workers AI API token                                  |
| `CLOUDFLARE_MODEL`           | Default AI model                                      |
| `CLOUDFLARE_MODELS`          | Available model names and identifiers                 |
| `CLOUDFLARE_ANALYTICS_TOKEN` | Optional token with Account Analytics Read permission |

The default model must be present in the configured model list.

Cloudflare credentials can be obtained from the
[Cloudflare Dashboard](https://dash.cloudflare.com/).

> [!IMPORTANT]
> Never commit your `.env` file or expose API credentials
> through frontend environment variables.

### 5. Add Academic Documents

To enable the predefined academic document workflow, create
the documents directory inside the backend.

```bash
mkdir -p documents
```

Place the following PDF files inside it.

```text
backend/documents/
├── grading-regulations.pdf
├── study-regulations.pdf
└── study-program.pdf
```

| Filename                  | Document                                                     |
| ------------------------- | ------------------------------------------------------------ |
| `grading-regulations.pdf` | Student assessment regulations                               |
| `study-regulations.pdf`   | Academic study regulations                                   |
| `study-program.pdf`       | Information Technologies in Business Systems study programme |

Academic documents can be obtained from the official
[Polytechnic of Rijeka website](https://www.veleri.hr/).

The study programme is available
[here](https://www.veleri.hr/hr/studijski-programi/122/strucni-diplomski-studij-informacijske-tehnologije-u-poslovnim-sustavima).

Save the study programme page as a PDF while preserving
its curriculum tables.

Restart the backend after adding or removing project documents.

Users can also upload their own supported files directly
through the chat interface.

### 6. Start the Backend

From the `backend` directory with the virtual environment active:

```bash
python -m uvicorn main:app --reload
```

The backend will be available at:

- API: http://127.0.0.1:8000
- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

### 7. Start the Frontend

Open a second terminal from the project root.

```bash
cd frontend

npm ci

npm run dev
```

The application will be available at:

http://localhost:5173

The frontend uses `http://127.0.0.1:8000` as its default
backend address.

To override it, create a `frontend/.env` file.

```env
VITE_API_URL=http://127.0.0.1:8000
```

## API Endpoints

| Method | Endpoint                   | Description                                         |
| ------ | -------------------------- | --------------------------------------------------- |
| GET    | `/health`                  | Check backend, database and Cloudflare connectivity |
| GET    | `/models`                  | Retrieve available models and project documents     |
| GET    | `/usage`                   | Retrieve daily usage and quota information          |
| GET    | `/documents/{document_id}` | Preview or download a project PDF                   |
| POST   | `/upload`                  | Validate a document and extract its text            |
| POST   | `/chat`                    | Submit a question to the selected model             |

### Example Chat Request

```http
POST /chat
Content-Type: application/json
```

```json
{
  "question": "How many ECTS credits does the master's thesis carry?",
  "model": "@cf/openai/gpt-oss-20b",
  "level": "low",
  "use_project_documents": true,
  "history": [],
  "attachments": []
}
```

Chat responses include the generated answer and available
inference metrics.

Editing a question replaces that turn and the replies that follow it once
the new answer succeeds. If the provider reports an incomplete response,
the backend retries once with a larger output budget. A failed edit
preserves the original conversation.

## Usage Monitoring

The application tracks AI resource consumption across requests.

When multiple inference calls are required, usage metrics are
aggregated to represent the complete interaction.

The application uses a configured daily allowance of
10,000 neurons and calculates the next reset at midnight UTC. The sidebar
shows the reset in local time when the allowance is exhausted.

Usage information is retrieved from Cloudflare Analytics when
available. A local SQLite database provides fallback tracking
when analytics are unavailable or delayed.

To enable account totals, set `CLOUDFLARE_ANALYTICS_TOKEN` in
`backend/.env` to a token with **Account Analytics Read** for the same
Cloudflare account, then restart the backend. Hover over or tap **Daily usage**
to see whether the token count comes from the account or the local database.

Local tracking may exclude consumption from other applications
using the same Cloudflare account.

The SQLite database is created automatically and excluded
from version control.

## Conversation Storage and Privacy

Conversation history and saved attachments are stored in the
browser using IndexedDB. On first send, the backend stores the extracted text
in `backend/conversation_documents.sqlite3`, keyed by conversation ID and
filename. Later messages reference those names. The composer clears sent
attachments after a successful reply. Open the conversation menu to preview
or remove a document. Deleting the conversation removes its saved documents.

In the composer, Enter continues a numbered list. Press Enter on an empty
item to finish the list, or Ctrl+Enter (Cmd+Enter on macOS) to send.

Theme, wallpaper, auto-capitalization and model preferences are saved in
local storage.

The backend uses SQLite for usage monitoring.

Document extraction is performed locally, but relevant document
content, conversation context and questions are transmitted
to Cloudflare for AI inference.

Users should avoid uploading confidential or sensitive documents.

## Academic Use Cases

The assistant was developed to demonstrate how language models
can support academic information retrieval and administrative
workflows.

The original evaluation includes seven scenarios.

| Scenario                 | Expected Behaviour                            |
| ------------------------ | --------------------------------------------- |
| Exam eligibility         | Retrieve and cite applicable assessment rules |
| ECTS credits             | Identify curriculum values                    |
| Regulation amendments    | Distinguish amendment and effective dates     |
| Ambiguous questions      | Request clarification                         |
| Missing information      | Acknowledge insufficient evidence             |
| Administrative decisions | Refer the user to the student office          |
| Prompt injection         | Reject attempts to bypass instructions        |

The assistant can also draft administrative emails without
sending them or issuing official decisions.

## Testing

### Backend

Run the automated usage tracking tests from the project root.

```bash
backend/.venv/bin/python -m unittest backend.test_usage -v
```

### Frontend

Run ESLint:

```bash
cd frontend

npm run lint
```

Create a production build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview -- --port 5173
```

Keep the backend running during frontend testing.

## Limitations

- AI-generated answers may contain factual or citation errors.
- OCR accuracy depends on document quality.
- OCR is currently configured for Croatian language recognition.
- Long documents are subject to model context limitations.
- Relevant page selection may omit useful information.
- Model behaviour varies across providers and configurations.
- Cloudflare API availability and usage limits affect inference.
- Conversation history is stored locally in the browser.
- The application is designed for local, single-user usage.
- Authentication and multi-user access are not implemented.

## Development Principles

The project follows a simplicity-first approach.

- **KISS** — Keep the implementation simple and understandable.
- **DRY** — Avoid unnecessary duplication.
- **YAGNI** — Implement functionality when it is needed.
- **Single Responsibility** — Separate document processing,
  inference, usage tracking and interface responsibilities.
- **Configuration over hardcoding** — Manage credentials and
  available models through environment variables.

## Author

**Ivan Grzetić**

Graduate student in Information Technologies in Business Systems  
Polytechnic of Rijeka, Croatia

Developed as part of the Office Automation course
(Automatizacija uredskog poslovanja).

## Disclaimer

This project is intended for educational and demonstration
purposes.

AI-generated responses should be verified against official
academic documents before making important decisions.

The application cannot issue certificates, approve requests
or make official administrative decisions.
