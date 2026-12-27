# Dokploy MCP Server

[![npm version](https://img.shields.io/npm/v/@dokploy/mcp.svg)](https://www.npmjs.com/package/@dokploy/mcp) [<img alt="Install in VS Code (npx)" src="https://img.shields.io/badge/VS_Code-VS_Code?style=flat-square&label=Install%20Dokploy%20MCP&color=0098FF">](https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%7B%22name%22%3A%22dokploy-mcp%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40dokploy%2Fmcp%40latest%22%5D%7D)

Dokploy MCP Server exposes the Dokploy API as tools consumable via the Model Context Protocol (MCP). It allows MCP-compatible clients (e.g., AI models, other applications) to interact with your Dokploy server programmatically.

With **682 tools** across **62 categories**, this server covers the Dokploy API — from project and application management to databases, notifications, SSO, Docker, backups, and more.

## Getting Started

### Requirements

- Bun >= v1.4.0 (or Docker)
- Cursor, VS Code, Claude Desktop, or another MCP Client
- A running Dokploy server instance

### Install in Cursor

Go to: `Settings` -> `Cursor Settings` -> `MCP` -> `Add new global MCP server`

Add this to your Cursor `~/.cursor/mcp.json` file. You may also install in a specific project by creating `.cursor/mcp.json` in your project folder. See [Cursor MCP docs](https://docs.cursor.com/context/model-context-protocol) for more info.

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

<details>
<summary>Alternative: Use Bun</summary>

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "bunx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

</details>

<details>
<summary>Alternative: Use Deno</summary>

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "deno",
      "args": ["run", "--allow-env", "--allow-net", "npm:@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

</details>

### Install in Windsurf

Add this to your Windsurf MCP config file. See [Windsurf MCP docs](https://docs.windsurf.com/windsurf/mcp) for more info.

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Install in VS Code

[<img alt="Install in VS Code (npx)" src="https://img.shields.io/badge/VS_Code-VS_Code?style=flat-square&label=Install%20Dokploy%20MCP&color=0098FF">](https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%7B%22name%22%3A%22dokploy-mcp%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40dokploy%2Fmcp%40latest%22%5D%7D)
[<img alt="Install in VS Code Insiders (npx)" src="https://img.shields.io/badge/VS_Code_Insiders-VS_Code_Insiders?style=flat-square&label=Install%20Dokploy%20MCP&color=24bfa5">](https://insiders.vscode.dev/redirect?url=vscode-insiders%3Amcp%2Finstall%3F%7B%22name%22%3A%22dokploy-mcp%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40dokploy%2Fmcp%40latest%22%5D%7D)

Add this to your VS Code MCP config file. See [VS Code MCP docs](https://code.visualstudio.com/docs/copilot/chat/mcp-servers) for more info.

```json
{
  "servers": {
    "dokploy-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Install in Claude Code

Add the MCP server to Claude Code using the CLI:

```bash
claude mcp add dokploy-mcp -- npx -y @dokploy/mcp
```

Then set the environment variables in your `.claude/settings.json` or pass them inline:

```bash
DOKPLOY_URL=https://your-dokploy-server.com DOKPLOY_API_KEY=your-token claude
```

### Install in Zed

Add this to your Zed `settings.json`. See [Zed Context Server docs](https://zed.dev/docs/assistant/context-servers) for more info.

```json
{
  "context_servers": {
    "dokploy-mcp": {
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Install in Claude Desktop

Add this to your Claude Desktop `claude_desktop_config.json` file. See [Claude Desktop MCP docs](https://modelcontextprotocol.io/quickstart/user) for more info.

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Install in BoltAI

Open the "Settings" page of the app, navigate to "Plugins," and enter the following JSON:

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "npx",
      "args": ["-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Install in Opencode

Add this to your OpenCode configuration (located by default in ~/.config/opencode/opencode.json or opencode.json for local/project config). See [Opencode MCP config](https://opencode.ai/docs/mcp-servers/) for more info.

```json
{
  "mcp": {
    "dokploy": {
      "type": "local",
      "command": ["npx", "-y", "@dokploy/mcp"],
      "environment": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      },
      "enabled": true
    }
  }
}
```

### Using Docker

The Docker container supports both **stdio** and **HTTP** transport modes, making it flexible for different deployment scenarios.

1.  **Build the Docker Image:**

    ```bash
    git clone https://github.com/Dokploy/mcp.git
    cd mcp
    docker build -t dokploy-mcp .
    ```

2.  **Manual Docker Commands:**

    **Stdio Mode (for MCP clients):**

    ```bash
    docker run -it --rm \
      -e DOKPLOY_URL=https://your-dokploy-server.com \
      -e DOKPLOY_API_KEY=your_token_here \
      dokploy-mcp
    ```

    **HTTP Mode (for web applications):**

    ```bash
    docker run -it --rm \
      -p 127.0.0.1:8080:3000 \
      -e MCP_TRANSPORT=http \
      -e MCP_AUTH_TOKEN="$(openssl rand -hex 32)" \
      -e DOKPLOY_URL=https://your-dokploy-server.com \
      -e DOKPLOY_API_KEY=your_token_here \
      dokploy-mcp
    ```

    Clients then send `Authorization: Bearer <MCP_AUTH_TOKEN>`; see [Authentication and limits](#authentication-and-limits).

3.  **Docker Compose:**

    Use the provided `docker-compose.yml` for production deployments:

    ```bash
    # Start HTTP service
    docker-compose up -d dokploy-mcp-http

    # View logs
    docker-compose logs -f dokploy-mcp-http
    ```

4.  **MCP Client Configuration:**

    **For stdio mode (Claude Desktop, VS Code, etc.):**

    ```json
    {
      "mcpServers": {
        "dokploy-mcp": {
          "command": "docker",
          "args": [
            "run",
            "-i",
            "--rm",
            "-e",
            "DOKPLOY_URL=https://your-dokploy-server.com",
            "-e",
            "DOKPLOY_API_KEY=your_token_here",
            "dokploy-mcp"
          ]
        }
      }
    }
    ```

    **For HTTP mode (web applications):**

    Start the HTTP server first, then configure your client to connect to `http://localhost:3000/mcp` with the header `Authorization: Bearer <MCP_AUTH_TOKEN>`. For Claude Code:

    ```bash
    claude mcp add --transport http dokploy http://localhost:3000/mcp \
      --header "Authorization: Bearer $MCP_AUTH_TOKEN"
    ```

### Install in Windows

The configuration on Windows is slightly different compared to Linux or macOS. Use `cmd` as the command wrapper:

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "@dokploy/mcp"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DOKPLOY_URL` | Yes | Your primary Dokploy server URL (e.g., `https://panel.example.com`; `/api` is appended automatically if not already present) |
| `DOKPLOY_FALLBACK_URL` | No | Optional fallback Dokploy URL (e.g., `http://127.0.0.1:13000` for a local SSH tunnel) used automatically when `DOKPLOY_URL` is unreachable or blocked by a proxy/WAF. `DOKPLOY_CUSTOM_HEADERS` are never sent to the fallback endpoint. Before sending credentials to fallback, the server verifies the Dokploy OpenAPI fingerprint (`GET /api/health` and `GET /api/project.all`). Use a dedicated local port (avoid `:3000` in HTTP mode). |
| `DOKPLOY_API_KEY` | Yes | Your Dokploy API authentication token |
| `DOKPLOY_CUSTOM_HEADERS` | No | JSON object of additional upstream request headers sent only to `DOKPLOY_URL` (never to `DOKPLOY_FALLBACK_URL`). Header names and values must be strings. Reserved headers cannot be set here: `x-api-key`, `content-type`, `accept`. |
| `DOKPLOY_TOOL_PRESET` | No | Predefined toolset to load: `all` (default), `minimal`, `core`, `deploy`, `databases`, or `git`. Useful for clients/providers that struggle with very large tool lists. |
| `DOKPLOY_ENABLED_TAGS` | No | Comma-separated list of tags to filter which tools are loaded (e.g., `project,application,postgres`) |
| `DOKPLOY_DISABLED_TAGS` | No | Comma-separated list of tags to exclude from the selected toolset. Applied after `DOKPLOY_TOOL_PRESET` or `DOKPLOY_ENABLED_TAGS`. |
| `DOKPLOY_TIMEOUT` | No | Request timeout in milliseconds (default: `30000`) |
| `DOKPLOY_RETRY_ATTEMPTS` | No | Number of retry attempts (default: `3`) |
| `DOKPLOY_RETRY_DELAY` | No | Delay between retries in milliseconds (default: `1000`) |
| `DOKPLOY_REDACT_ENV` | No | Ignored. Secret values are always removed from tool results; `false` only logs a warning at startup. See [Secrets never reach the model](#secrets-never-reach-the-model). |
| `DOKPLOY_REDACT_FIELDS` | No | Comma-separated extra field names to redact. They are added to the built-in list and cannot remove anything from it. A name matches a field when the field name ends with it, at any nesting depth, ignoring case, `_` and `-`. Built-in list: `env`, `buildArgs`, `buildSecrets`, `previewBuildSecrets`, `previewEnv`, `previewBuildArgs`, `password`, `currentPassword`, `appPassword`, `databasePassword`, `databaseRootPassword`, `redisPassword`, `mariadbPassword`, `mongoPassword`, `mysqlPassword`, `postgresPassword`, `registryPassword`, `token`, `accessToken`, `appToken`, `apiToken`, `botToken`, `refreshToken`, `metricsToken`, `secret`, `clientSecret`, `webhookSecret`, `githubClientSecret`, `githubWebhookSecret`, `apiKey`, `secretKey`, `secretAccessKey`, `accessKey`, `applicationKey`, `consumerKey`, `licenseKey`, `userKey`, `privateKey`, `privateKeyPass`, `encPrivateKey`, `encPrivateKeyPass`, `githubPrivateKey`, `sshKey`, `sshPrivateKey`, `customGitSSHKey`, `dockerAuth`, `authorization`, `cookie`, `credentials`, `connectionString`, `dsn`, `webhookUrl`. |
| `MCP_AUTH_TOKEN` | No (HTTP/SSE mode) | Bearer token every HTTP endpoint except `/health` requires. At least 32 characters of `A-Z`, `a-z`, `0-9` and `._~+/-`, for example `openssl rand -hex 32`; the server refuses to start with a shorter one. Unset: no authentication and a warning at startup. See [Authentication and limits](#authentication-and-limits). |

For Dokploy instances behind Cloudflare Access or a similar reverse proxy, pass service-token headers with placeholder values like this:

```bash
DOKPLOY_CUSTOM_HEADERS='{"CF-Access-Client-Id":"your-client-id.access","CF-Access-Client-Secret":"your-client-secret"}'
```

## Secrets never reach the model

The server removes secret values from every tool result and from its own log. This cannot be switched off.

- **Secret fields.** The built-in field list above is redacted at any depth. A string becomes `[REDACTED]`; booleans, numbers, `null`, empty strings and values the panel has already hidden are kept, so flags such as `secret: true` stay readable. Variable lists (`env`, `buildArgs`, `buildSecrets`, docker `Env`) keep the variable names: `NAME=[REDACTED]`.
- **Free text.** Every other string is scrubbed: logs, compose files, Traefik and container files (base64 file content is decoded, scrubbed and encoded again; binary content is replaced), error text. Values of secret-looking names in `NAME=value`, `key: value` and JSON, URL passwords, `Authorization` and `Bearer` tokens, `--password`-style flags, well-known token formats and PEM private keys become `[REDACTED]`. Variable references such as `${VAR}` and `${{project.VAR}}` are kept; an inline default (`${VAR:-default}`) is redacted.
- **Blind env tools.** `env-keys` lists variable names with `secret` and `empty` flags. `env-apply` changes single variables and never returns a value: `set` a value that is already known, `generate` a random secret on the server, `copy` a value from another service, `remove` a variable. A secret that only the user knows is entered in the Dokploy panel, not in the chat. Changes apply after a redeploy. Both tools are loaded with every preset and tag filter. They need a Dokploy version that provides `GET /env.keys` and `POST /env.apply`.
- **Comments and sections.** `env-keys` with `layout=true` also returns the text from top to bottom: variables by name, comments with their text, blank lines, and hidden lines whose text the panel withholds because it could hold a value (a commented-out assignment, an earlier assignment that a later one overrides, text dotenv cannot read). `env-apply` with `layout` takes the edited list back and rewrites only the order, comments and blank lines: section headers and notes are added as comment items, every variable keeps its stored text byte for byte, and the panel refuses the write if any value would read differently. A layout is sent alone with the revision it was read with, every variable and hidden line has to stay in it, and this server checks it against the current layout first, so that problems come back by name. Comment text that is shown also goes through the scrubber. A comment shown with `[REDACTED]` or `__DOKPLOY_REDACTED_SECRET__` in it keeps its stored text when it is sent with its ref alone, or back with exactly the text `env-keys` shows while that text is at most 500 characters (the input limit for a comment); a new text for it must not contain a placeholder. This needs a Dokploy version that provides `GET /env.layout`.
- **No full-replace writes.** Tools that need a whole env text (`*-saveEnvironment`, `settings-writeTraefikEnv`) are not listed. Every other tool rejects the fields `env`, `buildArgs`, `buildSecrets`, `previewEnv`, `previewBuildArgs` and `previewBuildSecrets`, because writing them would replace variables the model cannot see.
- **No write-back of redacted text.** An input that contains `[REDACTED]` or the bare `__DOKPLOY_REDACTED_SECRET__` is rejected. The one exception is an `env-apply` layout comment that comes back with its ref and exactly the text `env-keys` shows for it: it is sent by ref alone, so the panel keeps the stored text and no placeholder is written.
- **Restorable tokens.** In a compose file or a file mount the panel can hide a value behind a token of the form `__DOKPLOY_REDACTED_SECRET__XXXXXXXXXXXX__`. The server passes tokens through unchanged, and a token sent back where it was with `compose-update` (field `composeFile`) or `mounts-update` (field `content`) keeps the stored value: the panel restores it on save. Tokens are rejected in every other tool and field (apart from the unchanged layout comment above), must not be invented or altered, and cannot be mixed with `[REDACTED]` or the bare placeholder in the same text.
- **Errors.** The body of a failed API response is never passed on. The model gets a fixed message per status.

The free-text scrubber works from names and formats. A secret stored in a file under a neutral name (`FOO: value`) is not recognised, so keep secrets in env variables and reference them.

An agent that also has SSH access to a server can read the same secrets from a shell. [`guard/`](guard/README.md) holds Claude Code hooks that block the usual ways this happens by accident (`docker inspect`, `printenv`, `cat .env`, database dumps to the terminal) and scrub the output of SSH MCP tools. They are not a security boundary; a restricted server account is.

## Transport Modes

This MCP server supports multiple transport modes to suit different use cases:

### Stdio Mode (Default)

The default mode uses stdio for direct process communication, ideal for desktop applications and command-line usage.

```bash
# Run with stdio (default)
npx -y @dokploy/mcp
```

### HTTP Mode (Streamable HTTP + Legacy SSE)

Modern HTTP mode exposes the server via HTTP/HTTPS supporting **both modern and legacy protocols** for maximum compatibility:

- **Streamable HTTP (MCP 2025-03-26)** - Modern protocol with session management
- **Legacy SSE (MCP 2024-11-05)** - Backwards compatibility for older clients

```bash
# Run with HTTP mode
npx -y @dokploy/mcp --http
# or via environment variable
MCP_TRANSPORT=http npx -y @dokploy/mcp
```

**Modern Streamable HTTP Endpoints:**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/mcp` | POST | Client-to-server requests |
| `/mcp` | GET | Server-to-client notifications (SSE) |
| `/mcp` | DELETE | Session termination |
| `/health` | GET | Health check |

**Legacy SSE Endpoints (Backwards Compatibility):**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/sse` | GET | SSE stream initialization |
| `/messages` | POST | Client message posting |

#### Authentication and limits

Whoever can call these endpoints acts with the server's `DOKPLOY_API_KEY`. Set `MCP_AUTH_TOKEN` and every endpoint except `/health` requires `Authorization: Bearer <token>`: a missing or wrong token gets `401` with a `WWW-Authenticate` header, another scheme gets `400`. The token is checked before the body is read and compared in constant time. Without `MCP_AUTH_TOKEN` the endpoints stay open and the server logs a warning at startup, so only run it like that on `127.0.0.1`.

Request bodies are limited to 4 MB, with or without `Content-Length`; a larger body gets `413`.

`docker-compose.yml` publishes the port on `127.0.0.1` (`EXTERNAL_HOST`). Before you publish it on other interfaces, set `MCP_AUTH_TOKEN` and put TLS in front of the server, so the token does not travel in plain text.

## Available Tools (682)

This MCP server provides **682 tools** covering the Dokploy API, organized into **62 categories** — including projects, applications, Docker Compose, environments, deployments (with deploy freeze controls via `application-setDeployFreeze`, `compose-setDeployFreeze`, and `environment-setDeployFreeze`), databases (PostgreSQL, MySQL, MariaDB, MongoDB, Redis, LibSQL), servers, Docker, Swarm/Cluster, backups, notifications, Git providers, SSO, DNS/vault/forward-auth integrations, and blind environment variable management (`env-keys`, `env-apply`).

See the auto-generated [TOOLS.md](./TOOLS.md) for the complete, up-to-date catalog of all categories, tools, HTTP methods, and parameters.

Some API operations are left out on purpose: those that reveal a stored secret (`*-reveal*`, webhook secrets, certificate keys, project exports), and those that need a person to decide (deleting an account, transferring ownership, buying cloud servers, organization sign-in requirements, user impersonation list, MCP settings and connection revocation, and S3 environment auth settings). Use the panel for them.

Tools that change something that exists never fill in defaults. An optional field you leave out keeps its stored value, and a missing required field is reported instead of being reset.

### Tool Filtering

By default, the server exposes all Dokploy API tools. Some MCP clients and LLM providers can be slower or less reliable when very large tool lists are sent to the model. You can reduce the loaded tools with presets or tag filters.

Use `DOKPLOY_TOOL_PRESET` for common workflows:

| Preset | Included tags |
|--------|---------------|
| `all` | All tools (default) |
| `minimal` | `project`, `application` |
| `core` | `project`, `server`, `application` |
| `deploy` | `project`, `environment`, `server`, `application`, `compose`, `domain`, `deployment` |
| `databases` | `postgres`, `redis`, `mysql`, `mariadb`, `mongo`, `libsql` |
| `git` | `github`, `gitlab`, `bitbucket`, `gitea`, `gitProvider`, `registry`, `sshKey` |

```bash
# Recommended starting point for clients/providers sensitive to large toolsets
DOKPLOY_TOOL_PRESET=minimal
```

For exact control, set `DOKPLOY_ENABLED_TAGS`:

```bash
# Only load project, application, and postgres tools
DOKPLOY_ENABLED_TAGS=project,application,postgres
```

You can also remove categories from a preset:

```bash
DOKPLOY_TOOL_PRESET=core
DOKPLOY_DISABLED_TAGS=postgres,redis
```

If `DOKPLOY_ENABLED_TAGS` is set, it takes precedence over `DOKPLOY_TOOL_PRESET`. `DOKPLOY_DISABLED_TAGS` is applied last.

All tools include semantic annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`) to help MCP clients understand their behavior and safety characteristics.

## Architecture

Built with **@modelcontextprotocol/sdk**, **TypeScript**, and **Zod** for type-safe schema validation:

- **682 Tools** across **62 categories** covering the Dokploy API
- **Multiple Transports**: Stdio (default) and HTTP (Streamable HTTP + legacy SSE)
- **Auto-generated Tools**: Tools are generated from the Dokploy OpenAPI spec of the panel this server talks to
- **Tool Filtering**: Load only the categories you need via `DOKPLOY_ENABLED_TAGS`
- **Robust Error Handling**: Centralized API client with interceptors and retry logic
- **Type Safety**: Full TypeScript with Zod schema validation
- **Tool Annotations**: Semantic hints for MCP client behavior understanding

## Development

Clone the project and install dependencies:

```bash
git clone https://github.com/Dokploy/mcp.git
cd mcp
bun install
```

Build:

```bash
bun run build
```

Regenerate tools from the OpenAPI spec of your panel. For the fork, run `bun run generate:openapi` in the panel repository first; the spec on docs.dokploy.com describes the upstream panel.

```bash
bun run fetch-openapi ../dokploy/openapi.json
bun run generate
```

### Local Configuration Example

```json
{
  "mcpServers": {
    "dokploy-mcp": {
      "command": "bun",
      "args": ["/path/to/mcp/src/index.ts"],
      "env": {
        "DOKPLOY_URL": "https://your-dokploy-server.com",
        "DOKPLOY_API_KEY": "your-dokploy-api-token"
      }
    }
  }
}
```

### Testing with MCP Inspector

```bash
npx -y @modelcontextprotocol/inspector npx @dokploy/mcp
```

## Troubleshooting

### MCP Client Errors

1. Try adding `@latest` to the package name.

2. Make sure you are using Bun v1.4 or higher; the server runs on the Bun runtime.

3. Verify your `DOKPLOY_URL` and `DOKPLOY_API_KEY` environment variables are correctly set.

4. If too many tools are loading or your provider times out while processing tools, start with `DOKPLOY_TOOL_PRESET=minimal`, then use `DOKPLOY_ENABLED_TAGS` for exact category filtering if needed.

### Fallback Tunnel Failover (`DOKPLOY_FALLBACK_URL`)

If your primary `DOKPLOY_URL` can become temporarily unreachable or blocked by a WAF or reverse proxy during a long-lived MCP session, configure `DOKPLOY_FALLBACK_URL` to point at a local SSH tunnel (for example, `http://127.0.0.1:13000` forwarding to your Dokploy server's internal port):

```bash
DOKPLOY_URL=https://panel.example.com
DOKPLOY_FALLBACK_URL=http://127.0.0.1:13000
DOKPLOY_API_KEY=your-dokploy-api-token
```

- **Dedicated local port:** Prefer a dedicated local tunnel port such as `13000` instead of `:3000` to avoid colliding with HTTP mode (`dokploy-mcp --http` listens on `:3000`) or other local development servers.
- **Header isolation:** `DOKPLOY_CUSTOM_HEADERS` (such as WAF or reverse-proxy bypass headers) are sent **only** to `DOKPLOY_URL`, never to `DOKPLOY_FALLBACK_URL`.
- **Fingerprint verification:** Before sending `DOKPLOY_API_KEY` to `DOKPLOY_FALLBACK_URL`, the server sends unauthenticated `GET /api/health` (expecting `200` JSON with `{"ok": true}`) and `GET /api/project.all` (expecting `401` JSON with a string `message`) probes. If another local service occupies the port, credentials are not sent and the tool returns a static `fallback-unverified` error.
- **Automatic recovery:** When `DOKPLOY_URL` recovers, traffic automatically returns to the primary endpoint without restarting the MCP client.

## Contributing

We welcome contributions! If you'd like to contribute to the Dokploy MCP Server, please check out our [Contributing Guide](CONTRIBUTING.md).

## Support

If you encounter any issues, have questions, or want to suggest a feature, please [open an issue](https://github.com/Dokploy/mcp/issues) in our GitHub repository.

## License

This project is licensed under the [Apache License](LICENSE).
