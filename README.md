# 🤖 AI Agent CLI

A conversational AI agent that runs in your terminal. Give it natural-language instructions and it will reason through the task step-by-step, using tools to execute commands, read/write files, and open results in your browser.

Powered by **Google Gemini 2.0 Flash**.

## Features

- **Agentic reasoning loop** — START → THINK → TOOL → OBSERVE → OUTPUT
- **7 built-in tools** — execute commands, read/write/append/delete files, list directories, open browser
- **Structured JSON output** — uses Gemini's native JSON mode for reliable structured responses
- **Safety guardrails** — command timeouts (15s), max iteration limits, destructive command warnings
- **Beautiful CLI** — colored output, spinners, step icons, elapsed time tracking
- **Conversation memory** — maintains context across multiple messages in a session

## Setup

1. **Node.js ≥ 18** is required.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file with your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and replace `your-key-here` with your actual key from [Google AI Studio](https://aistudio.google.com/apikey).

## Usage

```bash
npm start
```

Then type any instruction:

```
❯ Create a responsive landing page for a coffee shop with a hero section, menu, and footer

❯ Read the contents of package.json and summarize the dependencies

❯ List all files in the current directory
```

### Built-in Commands

| Command | Description |
|---------|-------------|
| `help`  | Show available agent tools |
| `clear` | Clear conversation history |
| `exit`  | Quit the program |

## Available Agent Tools

| Tool | Description |
|------|-------------|
| `executeCommand(cmd)` | Run a shell command (15s timeout) |
| `readFile(filepath)` | Read a file's contents |
| `writeFile(filepath, content)` | Create or overwrite a file |
| `appendToFile(filepath, content)` | Append content to a file |
| `deleteFile(filepath)` | Delete a file |
| `listFiles(directory)` | List files in a directory |
| `openBrowser(filepath)` | Open an HTML file in the default browser |

## Architecture

```
User Input → Agent Loop → Gemini 2.0 Flash API
                ↕
         Tool Execution
       (fs, exec, browser)
                ↕
         OBSERVE result → fed back to LLM → next step
```

The agent follows a strict loop:
1. **START** — Acknowledge the request
2. **THINK** — Reason about next action (can repeat)
3. **TOOL** — Execute one tool, receive result
4. **OUTPUT** — Deliver final response

Maximum 30 iterations per request to prevent runaway loops.
