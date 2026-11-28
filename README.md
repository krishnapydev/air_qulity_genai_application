# ClearDay

ClearDay is a family-focused assistant for winter smog and urban air pollution. It creates location- and lifestyle-aware suggestions for lower-emission routines, cleaner indoor air, and sustainable alternatives, and explains the likely impact and limits of each step.

The app works without an AI account using built-in guidance. To enable generated plans, the server can call an OpenAI-compatible chat-completions API. The API key stays on the server and is never sent to the browser.

## Run locally

Requires Node.js 18 or newer.

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port.

## Enable AI-generated plans

Set the provider key in the server environment before starting the app:

```sh
export OPENAI_API_KEY="your-api-key"
export OPENAI_MODEL="gpt-4o-mini" # optional
export OPENAI_BASE_URL="https://api.openai.com/v1" # optional; use a trusted compatible provider
npm start
```

If the key is not configured or the provider is unavailable, ClearDay automatically uses its built-in guidance. Do not put provider keys in frontend files.

## Tests

```sh
npm test
```

ClearDay does not fetch live air-quality readings. Check your local official air-quality service for current conditions and follow local health guidance. Suggestions are general information, not medical advice; exact effects depend on local conditions.
