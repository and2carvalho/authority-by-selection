# Authority by Selection

A TypeScript experiment in separating an AI agent's proposed actions from human review. It includes a Vercel AI SDK tool that creates a proposal, an in-memory review step, and a **simulated** execution and comparison.

## What it demonstrates

- A model-facing tool defined with Vercel AI SDK and Zod produces an action proposal. It cannot run commands or change files.
- The example forces proposals through a separate review step; tests exercise rejection, approval and input validation.
- The existing engine simulates execution for demonstration. No model, API key, shell or Git operation is needed for the tests.

```ts
import { InMemoryAuthorityEngine } from "./src/engine.js";
import { createProposalTool } from "./src/ai-sdk.js";

const engine = new InMemoryAuthorityEngine();
const proposeAction = createProposalTool(engine);
// Include proposeAction in the tools passed to Vercel AI SDK's generateText.
// A separate human-facing workflow must review the returned proposalId.
```

## Run locally

Node.js 20+ is required.

```sh
npm ci
npm test
npx tsc --noEmit
```

## Limits

This is an educational prototype, not a security control. Execution is simulated, state is held in memory, and the comparison uses textual summaries rather than a byte-for-byte audit of real changes. Approval does not guarantee protection from prompt injection. The test invokes the SDK tool directly; it does not call an LLM or demonstrate a live provider integration. Do not use this prototype to authorize real commands or changes.

## License

The package metadata declares MIT; a license file has not yet been added.
