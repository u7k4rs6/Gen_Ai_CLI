import "dotenv/config";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { exec } from "child_process";
import fs from "fs/promises";
import path from "path";
import readline from "readline";
import chalk from "chalk";
import ora from "ora";
import open from "open";

// ─────────────────────────────────────────────
//  Startup Validation
// ─────────────────────────────────────────────

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY || API_KEY === "your-key-here") {
    console.error(
        chalk.red.bold("\n✖ GEMINI_API_KEY is not set.\n") +
        chalk.gray("  1. Copy .env.example to .env\n") +
        chalk.gray("  2. Replace 'your-key-here' with your actual Gemini API key\n") +
        chalk.gray("  3. Get a key at: https://aistudio.google.com/apikey\n")
    );
    process.exit(1);
}

// ─────────────────────────────────────────────
//  Tool Definitions
// ─────────────────────────────────────────────

const COMMAND_TIMEOUT_MS = 15_000;

async function executeCommand({ cmd }) {
    return new Promise((resolve) => {
        const child = exec(cmd, { timeout: COMMAND_TIMEOUT_MS }, (error, stdout, stderr) => {
            if (error) {
                if (error.killed) {
                    resolve(`Error: Command timed out after ${COMMAND_TIMEOUT_MS / 1000}s and was killed.`);
                } else {
                    resolve(`Error: ${error.message}${stderr ? `\nStderr: ${stderr}` : ""}`);
                }
            } else {
                resolve(stdout || stderr || "Command executed successfully with no output.");
            }
        });
    });
}

async function readFile({ filepath }) {
    try {
        const fullPath = path.resolve(process.cwd(), filepath);
        const data = await fs.readFile(fullPath, "utf-8");
        return data;
    } catch (error) {
        return `Error reading file: ${error.message}`;
    }
}

async function writeFile({ filepath, content }) {
    try {
        const fullPath = path.resolve(process.cwd(), filepath);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, content, "utf-8");
        return `File successfully written to ${filepath} (${content.length} chars)`;
    } catch (error) {
        return `Error writing file: ${error.message}`;
    }
}

async function appendToFile({ filepath, content }) {
    try {
        const fullPath = path.resolve(process.cwd(), filepath);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.appendFile(fullPath, content, "utf-8");
        return `Content appended to ${filepath} (${content.length} chars)`;
    } catch (error) {
        return `Error appending to file: ${error.message}`;
    }
}

async function deleteFile({ filepath }) {
    try {
        const fullPath = path.resolve(process.cwd(), filepath);
        await fs.unlink(fullPath);
        return `File deleted: ${filepath}`;
    } catch (error) {
        return `Error deleting file: ${error.message}`;
    }
}

async function listFiles({ directory }) {
    try {
        const fullPath = path.resolve(process.cwd(), directory || ".");
        const entries = await fs.readdir(fullPath, { withFileTypes: true });
        const formatted = entries.map((e) =>
            e.isDirectory() ? `📁 ${e.name}/` : `📄 ${e.name}`
        );
        return formatted.join("\n") || "(empty directory)";
    } catch (error) {
        return `Error listing directory: ${error.message}`;
    }
}

async function openBrowser({ filepath }) {
    try {
        const fullPath = path.resolve(process.cwd(), filepath);
        await open(fullPath);
        return `Opened in default browser: ${filepath}`;
    } catch (error) {
        return `Error opening browser: ${error.message}`;
    }
}

const TOOLS = {
    executeCommand,
    readFile,
    writeFile,
    appendToFile,
    deleteFile,
    listFiles,
    openBrowser,
};

// ─────────────────────────────────────────────
//  Gemini Client Setup
// ─────────────────────────────────────────────

const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
    },
});

// ─────────────────────────────────────────────
//  System Prompt
// ─────────────────────────────────────────────

const SYSTEM_PROMPT = `
You are an advanced AI Agent running inside a CLI terminal. You can reason through complex tasks and use tools to interact with the file system, run shell commands, and open files in the browser.

You operate using a strict step-by-step loop: START → THINK → TOOL → OBSERVE → OUTPUT.

## Response Format
You MUST respond with EXACTLY ONE JSON object per turn. No markdown, no extra text.
Schema:
{
  "step": "START" | "THINK" | "TOOL" | "OUTPUT",
  "content": "string — your thought, observation, or final message",
  "tool_name": "string — required only when step is TOOL",
  "tool_args": { ... }  // required only when step is TOOL
}

## Step Definitions
- **START**: Acknowledge the user request. Summarize what you will do.
- **THINK**: Reason about your next action. You may have multiple THINK steps.
- **TOOL**: Call exactly one tool. Set tool_name and tool_args.
- **OBSERVE**: (injected by the system) You will receive the tool's result as the next message. Do NOT generate this step yourself.
- **OUTPUT**: Deliver the final answer or status to the user. This ends your turn.

## Available Tools

1. **executeCommand(cmd: string)**
   Run a shell command. Output is returned. Commands time out after 15 seconds.
   SAFETY: Never run destructive commands like \`rm -rf /\`, \`mkfs\`, or anything that modifies system files outside the working directory.

2. **readFile(filepath: string)**
   Read the full contents of a file (relative to cwd).

3. **writeFile(filepath: string, content: string)**
   Create or overwrite a file. Always write the COMPLETE file content — no placeholders or abbreviations. Parent directories are created automatically.

4. **appendToFile(filepath: string, content: string)**
   Append content to the end of an existing file (or create it).

5. **deleteFile(filepath: string)**
   Delete a file.

6. **listFiles(directory: string)**
   List files and directories. Use "." for the current directory.

7. **openBrowser(filepath: string)**
   Open an HTML file in the default browser. IMPORTANT: Only call this AFTER all HTML, CSS, and JS files are fully written. Opening before they are ready will show a broken page.

## Rules
- Output exactly ONE JSON object per turn.
- When creating websites or multi-file projects, write ALL files (HTML, CSS, JS) before opening the browser.
- Make websites beautiful, modern, and responsive by default.
- If a task requires multiple tool calls, do them one at a time — call a tool, wait for the OBSERVE, then continue.
- If you encounter an error from a tool, try to fix it or explain what went wrong.
- Always prefer relative file paths.

## Example Flow
User: "Create a landing page"
→ {"step":"START","content":"I'll create a modern landing page with HTML, CSS, and JS."}
→ {"step":"THINK","content":"First I'll write the HTML structure."}
→ {"step":"TOOL","tool_name":"writeFile","tool_args":{"filepath":"index.html","content":"<!DOCTYPE html>..."}}
   [system injects OBSERVE with result]
→ {"step":"THINK","content":"HTML done. Now I'll write the stylesheet."}
→ {"step":"TOOL","tool_name":"writeFile","tool_args":{"filepath":"styles.css","content":"body { ... }"}}
   [system injects OBSERVE with result]
→ {"step":"THINK","content":"All files written. Opening in browser."}
→ {"step":"TOOL","tool_name":"openBrowser","tool_args":{"filepath":"index.html"}}
   [system injects OBSERVE with result]
→ {"step":"OUTPUT","content":"Landing page created and opened in your browser!"}
`;

// ─────────────────────────────────────────────
//  Agent Loop
// ─────────────────────────────────────────────

const conversationHistory = [];
const MAX_ITERATIONS = 30;
const MAX_RETRIES = 3;
const OBSERVE_PREVIEW_LEN = 800;

const STEP_ICONS = {
    START: chalk.green("🟢 START"),
    THINK: chalk.cyan("🧠 THINK"),
    TOOL: chalk.magenta("🔧 TOOL "),
    OBSERVE: chalk.yellow("👁  OBSERVE"),
    OUTPUT: chalk.greenBright("✅ OUTPUT"),
};

function truncate(str, max) {
    if (str.length <= max) return str;
    return str.slice(0, max) + chalk.gray(`\n   ... (${str.length - max} more chars truncated)`);
}

async function agentLoop(userMessage) {
    conversationHistory.push({ role: "user", parts: [{ text: userMessage }] });

    let iterations = 0;
    let consecutiveErrors = 0;

    while (iterations < MAX_ITERATIONS) {
        iterations++;
        const iterStart = Date.now();
        const spinner = ora({ text: "Agent is thinking...", spinner: "dots12" }).start();

        let responseText;
        try {
            const chat = model.startChat({
                history: [
                    { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
                    { role: "model", parts: [{ text: '{"step":"START","content":"System prompt loaded. Ready for instructions."}' }] },
                    ...conversationHistory,
                ],
            });

            const result = await chat.sendMessage("");
            responseText = result.response.text();
            consecutiveErrors = 0;
        } catch (error) {
            spinner.fail(chalk.red(`API Error: ${error.message}`));
            consecutiveErrors++;
            if (consecutiveErrors >= MAX_RETRIES) {
                console.log(chalk.red("\nToo many consecutive API errors. Stopping.\n"));
                break;
            }
            const backoff = Math.min(2000 * Math.pow(2, consecutiveErrors), 16000);
            console.log(chalk.gray(`  Retrying in ${backoff / 1000}s...`));
            await new Promise((r) => setTimeout(r, backoff));
            continue;
        }

        spinner.stop();

        let parsed;
        try {
            const cleaned = responseText.trim();
            parsed = JSON.parse(cleaned);
            if (Array.isArray(parsed)) {
                parsed = parsed[0];
            }
        } catch {
            try {
                let fixed = responseText.trim();
                if (fixed.startsWith("{") && fixed.endsWith("}")) {
                    fixed = "[" + fixed.replace(/}\s*\{/g, "},{") + "]";
                    const arr = JSON.parse(fixed);
                    parsed = arr[0];
                } else {
                    throw new Error("Unfixable");
                }
            } catch {
                console.log(chalk.red("  ⚠ LLM returned invalid JSON. Asking it to retry..."));
                conversationHistory.push({
                    role: "model",
                    parts: [{ text: responseText }],
                });
                conversationHistory.push({
                    role: "user",
                    parts: [{ text: 'Error: Your response was not valid JSON. Respond with EXACTLY ONE JSON object matching the schema: {"step":"...","content":"..."}' }],
                });
                continue;
            }
        }

        conversationHistory.push({
            role: "model",
            parts: [{ text: JSON.stringify(parsed) }],
        });

        const step = parsed.step;
        const elapsed = ((Date.now() - iterStart) / 1000).toFixed(1);

        if (step === "START") {
            console.log(`\n${STEP_ICONS.START} ${parsed.content} ${chalk.gray(`(${elapsed}s)`)}`);
        } else if (step === "THINK") {
            console.log(`${STEP_ICONS.THINK} ${parsed.content} ${chalk.gray(`(${elapsed}s)`)}`);
        } else if (step === "TOOL") {
            const toolName = parsed.tool_name;
            const toolArgs = typeof parsed.tool_args === "string" ? JSON.parse(parsed.tool_args) : parsed.tool_args || {};

            console.log(`${STEP_ICONS.TOOL} ${chalk.bold(toolName)}(${chalk.gray(formatToolArgs(toolArgs))}) ${chalk.gray(`(${elapsed}s)`)}`);

            const toolSpinner = ora({ text: `Running ${toolName}...`, spinner: "dots" }).start();
            let observation = "";

            if (!TOOLS[toolName]) {
                observation = `Error: Unknown tool "${toolName}". Available tools: ${Object.keys(TOOLS).join(", ")}`;
                toolSpinner.fail(chalk.red(observation));
            } else {
                try {
                    observation = await TOOLS[toolName](toolArgs);
                    toolSpinner.succeed(chalk.dim("Done"));
                } catch (error) {
                    observation = `Error executing ${toolName}: ${error.message}`;
                    toolSpinner.fail(chalk.red(observation));
                }
            }

            console.log(`${STEP_ICONS.OBSERVE} ${truncate(observation, OBSERVE_PREVIEW_LEN)}`);

            conversationHistory.push({
                role: "user",
                parts: [{ text: JSON.stringify({ step: "OBSERVE", content: observation }) }],
            });
        } else if (step === "OUTPUT") {
            console.log(`\n${STEP_ICONS.OUTPUT} ${parsed.content}\n`);
            break;
        } else {
            console.log(chalk.red(`  ⚠ Unknown step: "${step}". Asking agent to correct...`));
            conversationHistory.push({
                role: "user",
                parts: [{ text: `Error: Unknown step "${step}". Use one of: START, THINK, TOOL, OUTPUT.` }],
            });
        }
    }

    if (iterations >= MAX_ITERATIONS) {
        console.log(chalk.red("\n⚠ Reached maximum iteration limit (safety cutoff). Halting.\n"));
    }
}

function formatToolArgs(args) {
    const entries = Object.entries(args);
    return entries
        .map(([k, v]) => {
            const val = typeof v === "string" ? (v.length > 60 ? v.slice(0, 60) + "..." : v) : JSON.stringify(v);
            return `${k}: ${val}`;
        })
        .join(", ");
}

// ─────────────────────────────────────────────
//  CLI Interface
// ─────────────────────────────────────────────

function showBanner() {
    console.log(chalk.cyan.bold(`
╔══════════════════════════════════════════════╗
║            🤖 AI Agent CLI v2.0             ║
<<<<<<< HEAD
║     Powered by Google Gemini 2.5 Flash      ║
=======
║     Powered by Google Gemini 2.0 Flash      ║
>>>>>>> b355b3f9653335f0fc8eee3e034c8197e1b509bf
╚══════════════════════════════════════════════╝`));
    console.log(chalk.gray(`
  Commands:
    • Type any instruction to get started
    • ${chalk.white("help")}  — show available agent tools
    • ${chalk.white("clear")} — clear conversation history
    • ${chalk.white("exit")}  — quit the program
`));
}

function showHelp() {
    console.log(chalk.cyan.bold("\n  Available Agent Tools:\n"));
    const tools = [
        ["executeCommand", "Run a shell command"],
        ["readFile", "Read a file's contents"],
        ["writeFile", "Create or overwrite a file"],
        ["appendToFile", "Append to a file"],
        ["deleteFile", "Delete a file"],
        ["listFiles", "List directory contents"],
        ["openBrowser", "Open HTML file in browser"],
    ];
    for (const [name, desc] of tools) {
        console.log(`  ${chalk.magenta("•")} ${chalk.bold(name)} — ${chalk.gray(desc)}`);
    }
    console.log();
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.blueBright.bold("\n❯ "),
});

showBanner();
rl.prompt();

rl.on("line", async (line) => {
    const input = line.trim();
    if (!input) {
        rl.prompt();
        return;
    }

    const lower = input.toLowerCase();
    if (lower === "exit" || lower === "quit") {
        console.log(chalk.gray("\nGoodbye! 👋\n"));
        process.exit(0);
    }
    if (lower === "help") {
        showHelp();
        rl.prompt();
        return;
    }
    if (lower === "clear") {
        conversationHistory.length = 0;
        console.log(chalk.gray("\n  Conversation history cleared.\n"));
        rl.prompt();
        return;
    }

    rl.pause();
    await agentLoop(input);
    rl.resume();
    rl.prompt();
});

rl.on("close", () => {
    console.log(chalk.gray("\nGoodbye! 👋\n"));
    process.exit(0);
});
