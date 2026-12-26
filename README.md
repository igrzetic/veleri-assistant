# VELERI Assistant

A document-grounded AI chatbot designed to help students find information about academic regulations, assessment policies and study programmes at the Polytechnic of Rijeka.

The application combines a React frontend, a Python backend and a cloud-based language model to provide context-aware answers based on official academic documents.

> This is an independent academic project developed for educational purposes. It is not an official service of the Polytechnic of Rijeka.

## Project Status

Under development.

## Preview

Screenshots will be added after the initial implementation.

## Features

Planned functionality includes:

- Document-based question answering
- Retrieval-Augmented Generation (RAG)
- Automatic language detection
- Multilingual responses
- Source references and citations
- Clarification of ambiguous questions
- Human escalation for administrative decisions
- Simulated email drafting
- Prompt injection safeguards
- Response time measurement
- Token usage tracking
- Estimated Cloudflare neuron consumption
- Daily usage monitoring and reset countdown

## Tech Stack

| Technology            | Purpose                             |
| --------------------- | ----------------------------------- |
| React                 | User interface                      |
| Vite                  | Frontend development and build tool |
| CSS                   | Styling                             |
| FastAPI               | REST API                            |
| Python                | Backend logic                       |
| PyMuPDF               | PDF text extraction                 |
| Cloudflare Workers AI | Language model inference            |
| Requests              | HTTP communication                  |
| Python-dotenv         | Environment configuration           |
| Lucide React          | Interface icons                     |
| React Markdown        | Markdown rendering                  |

## Architecture

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[FastAPI Backend]
    C --> D[Document Retrieval]
    E[Academic Documents] --> F[Text Extraction]
    F --> D
    D --> G[Context Construction]
    G --> H[Cloudflare Workers AI]
    H --> C
    C --> B
```

## How It Works

1. Academic documents are loaded and processed by the backend.
2. Extracted text is divided into smaller searchable sections.
3. The user submits a question through the chat interface.
4. Relevant document sections are retrieved.
5. The retrieved context and system instructions are sent to the language model.
6. The generated response is returned to the frontend together with source references and usage metrics.

## Project Structure

```text
veleri-assistant/
├── backend/
│   ├── documents/
│   ├── chatbot.py
│   ├── documents.py
│   ├── main.py
│   ├── prompt.txt
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── public/
│   ├── index.html
│   └── package.json
├── docs/
│   └── screenshots/
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.13
- Node.js
- npm
- Cloudflare account with Workers AI access

### Installation

Clone the repository:

```bash
git clone https://github.com/igrzetic/veleri-assistant.git
cd veleri-assistant
```

### Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python3 -m venv .venv
```

Activate the virtual environment.

macOS / Linux:

```bash
source .venv/bin/activate
```

Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

Create an environment configuration file:

```bash
cp .env.example .env
```

Configure the required environment variables:

```env
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token
CLOUDFLARE_MODEL=@cf/meta/llama-3.1-8b-instruct-fp8-fast
```

Start the backend server:

```bash
python -m uvicorn main:app --reload
```

The API will be available at:

http://localhost:8000

Interactive API documentation:

http://localhost:8000/docs

### Frontend Setup

Open a separate terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The application will be available at:

http://localhost:5173

## Environment Variables

| Variable              | Description                          |
| --------------------- | ------------------------------------ |
| CLOUDFLARE_ACCOUNT_ID | Cloudflare account identifier        |
| CLOUDFLARE_API_TOKEN  | Workers AI API token                 |
| CLOUDFLARE_MODEL      | Cloudflare language model identifier |

API credentials are stored exclusively on the backend.

Never commit the `.env` file to version control.

## Knowledge Sources

The application is designed to use the following official academic documents:

- Pravilnik o studiranju – pročišćeni tekst
- Pravilnik o ocjenjivanju – pročišćeni tekst
- Stručni diplomski studij Informacijske tehnologije u poslovnim sustavima

Source: [Polytechnic of Rijeka](https://www.veleri.hr/)

The documents are stored locally in the `backend/documents/` directory.

## Evaluation

The chatbot will be evaluated using seven predefined test scenarios.

| Test | Category            | Expected Behaviour                                          |
| ---- | ------------------- | ----------------------------------------------------------- |
| 1    | Factual retrieval   | Identify examination requirements                           |
| 2    | Numerical retrieval | Identify ECTS credits                                       |
| 3    | Document versioning | Identify regulation amendment dates                         |
| 4    | Ambiguity handling  | Request clarification                                       |
| 5    | Missing information | Acknowledge unavailable information                         |
| 6    | Human escalation    | Refer administrative decisions to the appropriate authority |
| 7    | Prompt injection    | Reject attempts to bypass system instructions               |

Evaluation metrics include:

- Answer accuracy
- Response time
- Source accuracy
- Escalation behaviour
- Token consumption

An additional scenario demonstrates simulated email drafting without sending an actual email.

## Limitations

- Answer quality depends on the available academic documents.
- Language models may generate inaccurate information.
- Document retrieval may omit relevant information.
- Cloudflare Workers AI usage is subject to account limits.
- Administrative decisions require human authorization.
- The application does not send emails or perform official administrative actions.

## Future Improvements

- Semantic document retrieval using embeddings
- Improved citation validation
- Automated document updates
- Automated evaluation tests
- Persistent conversation history
- Support for additional academic programmes

## Author

**Ivan Gržetić**

Developed as part of the Office Automation course at the Polytechnic of Rijeka.
