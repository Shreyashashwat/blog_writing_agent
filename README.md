# Draftroom

Draftroom is a self-correcting blog-writing demo built with LangChain, LangGraph, FastAPI, and Groq. A writer creates an initial draft, a reviewer checks it, and a reviser applies feedback when needed. The review loop stops when the reviewer approves the draft or the revision limit is reached.

## Features

- Browser interface for submitting a writing topic
- Writer, reviewer, and reviser workflow with a visible execution trace
- Scrollable final-draft panel and a focus reader for long responses
- Copy-to-clipboard support
- Command-line demo
- Configurable Groq model and maximum revision count

## Requirements

- Python 3.10 or later
- A Groq API key

## Setup on Windows

Open PowerShell in the project directory and create a virtual environment:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Create or edit the `.env` file in the project directory:

```dotenv
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
MAX_REVISIONS=2
```

Keep the API key private. `.env` is listed in `.gitignore`.

## Run the web app

With the virtual environment active:

```powershell
python -m uvicorn app:app --reload
```

Open <http://127.0.0.1:8000>. The interactive API documentation is at <http://127.0.0.1:8000/docs>.

The app also supports:

- `GET /` — serves the Draftroom interface
- `POST /api/run` — runs the writing workflow

Example request body:

```json
{
  "topic": "How AI agents are changing everyday work"
}
```

## Run the command-line demo

```powershell
python code.py
```

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Authenticates requests to Groq; required | — |
| `GROQ_MODEL` | Groq model ID used by the agents | `openai/gpt-oss-120b` |
| `MAX_REVISIONS` | Maximum times the reviser can update a draft | `2` |

## Project layout

```text
app.py                 FastAPI web app and API endpoint
backend.py             LangGraph workflow and CLI demo
code.py                CLI entry point
templates/index.html   Browser interface markup
static/style.css       Interface styling
static/app.js          Workflow interactions and result rendering
requirements.txt       Python dependencies
```
