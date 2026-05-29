# Vozz AI — Universal Provider Support Implementation Plan

> **For Hermes:** Use subagent-driven-development + deepseek-v4-pro-coding skills to implement this plan task-by-task.

**Goal:** Make Vozz AI in Electronic ERP support ANY OpenAI-compatible API provider (DeepSeek, OpenAI, Together, etc.) in addition to existing Ollama and Google Gemini support.

**Architecture:** Add a third provider path using the OpenAI `/v1/chat/completions` format. User configures base URL + API key + model name in settings. The chat component routes to Ollama, Google, or OpenAI-compatible based on the provider setting.

**Tech Stack:** React 19, TypeScript, Ant Design, Firebase

---

## Task 1: Update Vozz Settings Type (types.ts)

**Objective:** Add `'openai-compatible'` to provider union type and add `baseUrl` string field.

**Files:**
- Modify: `types.ts:595-631`

**Details:**
Change provider from `'local' | 'google'` to `'local' | 'google' | 'openai-compatible'`
Add field: `baseUrl: string` inside the vozz settings object

**Verification:** TypeScript compiles without errors (tsc or vite build).

---

## Task 2: Update Settings UI — Add OpenAI-Compatible Provider (SettingsAdvancedContent.tsx)

**Objective:** Add "OpenAI Compatible" as a third provider option in the AI provider selector section, with base URL input field.

**Files:**
- Modify: `components/settings/SettingsAdvancedContent.tsx:229-332`

**Details:**
1. Add third button in the AI Provider section alongside Local (Ollama) and Google AI
2. When `'openai-compatible'` is selected, show:
   - Base URL input (placeholder: `https://api.deepseek.com/v1`)
   - API Key input (password field with visibility toggle)
   - Model name input
   - Temperature slider
   - Max tokens input
3. Keep Ollama section with localHost, model, remoteEndpoint fields (unchanged)
4. Keep Google section with apiKey, model dropdown (unchanged)

**Verification:** Settings page renders all 3 provider options. OpenAI-Compatible section shows base URL + API key fields.

---

## Task 3: Add OpenAI-Compatible Chat Path (AIAssistant.tsx)

**Objective:** Add a third request path in the `handleSend` function that sends via OpenAI `/v1/chat/completions` format.

**Files:**
- Modify: `components/AIAssistant.tsx:266-355`

**Details:**
1. In the `handleSend` function, add an `else if` branch for `provider === 'openai-compatible'`
2. The request format should be OpenAI-compatible:
   ```typescript
   {
     model: model,
     messages: [
       { role: 'system', content: systemPrompt },
       { role: 'user', content: userMessage.content }
     ],
     temperature,
     max_tokens: maxTokens,
     stream: false
   }
   ```
3. POST to `${baseUrl}/chat/completions` with Authorization: `Bearer ${apiKey}`
4. Parse response: `data.choices[0].message.content`
5. Add a `normalizeBaseUrl` helper that ensures URL doesn't end with `/chat/completions` already
6. Update the `isLocalProvider` references — replace with a more generic check or use switch on provider value

**Also update:**
- The default model should be `deepseek-chat` for OpenAI-compatible provider
- The default baseUrl should be `https://api.deepseek.com/v1`
- Remove or update the hardcoded fallback API key (`'AIzaSy...0yZ4'`) — use empty string fallback instead

**Verification:** AIAssistant can call DeepSeek, OpenAI, or any OpenAI-compatible API and render the response.

---

## Task 4: Update AIAssistant Provider Logic (AIAssistant.tsx top section)

**Objective:** Update the component's provider detection logic to handle all 3 providers cleanly.

**Files:**
- Modify: `components/AIAssistant.tsx:74-145`

**Details:**
1. Replace `isLocalProvider` with a provider string check
2. Update the welcome message (still says "Vozz")
3. Update default model selection logic:
   - `local` → `qwen2.5:1.5b`
   - `google` → `gemini-2.0-flash`
   - `openai-compatible` → `deepseek-chat`

**Verification:** Component renders correctly for all provider settings.

---

## Task 5: Update Default Settings (SettingsAdvancedContent.tsx)

**Objective:** Update the default vozzSettings object to include the new `baseUrl` field with sensible defaults.

**Files:**
- Modify: `components/settings/SettingsAdvancedContent.tsx:126-158`

**Details:**
Add `baseUrl: 'https://api.deepseek.com/v1'` to the default vozz settings object.

**Verification:** Default settings load correctly with baseUrl = `https://api.deepseek.com/v1`.

---

## Verification Steps

1. Build the project: `cd /home/jmfiveofive/jm505-erp && npm run build` (or vite build equivalent)
2. Check for TypeScript compilation errors
3. Verify all 3 provider paths in the settings UI render correctly
4. Verify the OpenAI-compatible API call format matches the standard
