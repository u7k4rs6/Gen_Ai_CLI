<div align="center">

# AI Agent CLI

**A terminal-native AI agent that thinks, plans, and acts.**

Give it a natural-language instruction. Watch it reason through the task step-by-step — running commands, reading and writing files, and opening results right in your browser.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Gemini](https://img.shields.io/badge/Gemini-2.5%20Flash-4285F4?style=flat-square&logo=google&logoColor=white)](https://aistudio.google.com)
[![License](https://img.shields.io/badge/License-ISC-blue?style=flat-square)](LICENSE)

</div>

---

## What it can do

- **Think before acting** — follows a strict `START -> THINK -> TOOL -> OBSERVE -> OUTPUT` loop
- **Execute shell commands** — runs terminal commands with a 15-second safety timeout
- **Read & write files** — create, update, append, or delete files in your working directory
- **Browse results** — opens generated HTML pages directly in your default browser
- **Remember context** — maintains conversation history across the full session
- **Recover from errors** — auto-retries on API failures with exponential backoff

---

## Quick Start

**1. Install dependencies**
```bash
npm install
```

**2. Add your Gemini API key**
```bash
cp .env.example .env
```
Edit `.env` and replace `your-key-here` with a key from [Google AI Studio](https://aistudio.google.com/apikey).

**3. Run**
```bash
npm start
```

---

## Example prompts

```
> Create a responsive landing page for a coffee shop with a hero, menu, and footer

> Read package.json and summarize the dependencies

> Find all .js files in this directory and count the lines in each

> Write a Python script that generates a Fibonacci sequence and run it
```

---

## Agent Tools

| Tool | What it does |
|------|-------------|
| `executeCommand(cmd)` | Run any shell command (15s timeout) |
| `readFile(filepath)` | Read a file's full contents |
| `writeFile(filepath, content)` | Create or overwrite a file |
| `appendToFile(filepath, content)` | Append content to an existing file |
| `deleteFile(filepath)` | Delete a file |
| `listFiles(directory)` | List files and folders in a directory |
| `openBrowser(filepath)` | Open an HTML file in your default browser |

---

## CLI Commands

| Command | Description |
|---------|-------------|
| `help`  | List all available agent tools |
| `clear` | Clear conversation history and start fresh |
| `exit`  | Quit |

---

## How it works

```
You --> Agent Loop --> Gemini 2.5 Flash
             |
       +------------+
       |   START    |  Acknowledge the task
       |   THINK    |  Reason about next action
       |   TOOL     |  Call one tool, get result
       |  OBSERVE   |  Feed result back to model
       |   OUTPUT   |  Deliver final answer
       +------------+
```

Each iteration is capped at **30 steps** to prevent runaway loops. The model responds in strict JSON, no hallucinated tool calls.

---

## Requirements

- Node.js >= 18
- A free [Gemini API key](https://aistudio.google.com/apikey)
