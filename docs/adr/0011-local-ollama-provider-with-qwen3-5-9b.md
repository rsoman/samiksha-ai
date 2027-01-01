# 0011: Ollama as the local model provider, with qwen3.5:9b as the starting model

- **Status:** proposed
- **Date:** 2027-01-02
- **Supersedes:** none

## Context

The PRD leaves the initial inference provider and model open (section 11) and asks for a provider
abstraction, so the provider or model can change without rewriting the rest of the api (section
6.4). It also asks that context and output limits are configured for the chosen model, and that the
advertised context size is never treated as the whole safe input budget (section 4).

`docs/system/architecture.md` plans a hosted provider. Initial development, testing and evaluation
of summaries run on a developer's computer instead, to keep the initial budget low while the
prompts are refined (issue #7). Ollama cannot run inside AWS Lambda (ADR 0004), so a hosted
provider is still needed before the first deploy.

Milestone 0.1.0 needs a default model and context size before issue #7 gets its spec.

## Options considered

### Provider for local work

1. Ollama: runs models locally behind an HTTP API, with a per-request context size (`num_ctx`),
   structured output that follows a JSON schema, and a reported input token count
   (`prompt_eval_count`) that lets the api detect a truncated prompt.
2. A hosted provider from the start: no local setup, but every development, test and evaluation
   run costs money.
3. Another local runtime (for example a llama.cpp server or LM Studio): similar capability, but
   Ollama is the most common choice and its API is already assumed by issues #7 and #8.

### Starting model (from the Ollama library pages, read 2027-01-02)

| Model | Parameters | Download | Context (listed) | Notes |
|---|---|---|---|---|
| `qwen3.5:9b` (Q4_K_M) | 8.95B | 6.6 GB | 256K | tools, thinking; Apache 2.0 |
| `gemma4:12b` (Q4_K_M) | 11.9B | 8.0 GB | not stated | tools, thinking; Apache 2.0 |
| `qwen3.5:4b` (Q4_K_M) | about 4B | 3.3 GB | 256K | smaller fallback for slower machines |
| `gemma4:26b` (mixture of experts) | 25.2B total, 3.8B active | not stated | 256K | needs much more memory |

No reliable side-by-side quality comparison for book summaries was found for these models.

## Decision

Proposed, awaiting the owner's approval:

- Ollama is the model provider for local development, the local test suite and summary evaluation.
  It runs as its own process; no model or runtime is bundled into the api.
- The starting model is `qwen3.5:9b`. `gemma4:12b` is the second model in the local suite, so the
  two can be compared on the same books. The better one after the first evaluated summaries
  becomes the default, recorded by updating this ADR.
- The starting context size is 32,768 tokens. The listed 256K window is not the limit that
  matters locally: memory use grows with the context, so the size is raised only when the
  developer's computer stays fast enough. Long books are split into parts (issue #9), so a smaller
  window still works.
- Summary calls turn thinking off (`think: false`), because thinking adds hidden tokens and time
  to every call, and use a lower temperature than the model's default of 1, starting at 0.3, so
  summaries vary less between runs. Both are starting values to tune during evaluation.
- `OLLAMA_MODEL` and `MODEL_CONTEXT_TOKENS` stay required settings with no default in code
  (issue #7), so each developer chooses values that fit their machine. `api/.env.example` shows
  `qwen3.5:9b` and `32768`.
- The model is recorded in each result as `ollama/qwen3.5:9b`, so summaries from different models
  are never mixed, in evaluation or in the cache (ADR 0002).
- A hosted provider for production is chosen in its own ADR before the first deploy, behind the
  same provider interface.

## Consequences

- Development, tests and evaluation have no per-call cost. Each developer needs Ollama installed
  and the model pulled (6.6 GB for `qwen3.5:9b`).
- Summary speed and quality depend on the developer's computer. The time limits of ADR 0009 may
  need raising for long books on a slow machine.
- Summaries from a local model may differ in quality from the later hosted model. Evaluation
  results are recorded with the model that produced them, and are checked again when the hosted
  provider arrives.
- Two facts are not yet confirmed and are checked in issues #7 and #8: how much memory each
  context size needs for `qwen3.5:9b`, and whether it follows the summary JSON schema reliably
  with thinking off. If either fails, `qwen3.5:4b` or `gemma4:12b` is tried next.
- `docs/system/architecture.md`, which says "hosted", is updated by the code PR for issue #7.
