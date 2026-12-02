import { describe, expect, it } from "vitest";
import { InMemoryAuthorityEngine } from "../src/engine.js";
import { createProposalTool } from "../src/ai-sdk.js";

describe("Vercel AI SDK proposal tool", () => {
  it("requires review and simulates execution only after approval", async () => {
    const engine = new InMemoryAuthorityEngine();
    const proposal = await createProposalTool(engine).execute({ type: "shell_command", target: "echo hello", rationale: "demo" }, {});
    expect(proposal.status).toBe("pending_review");
    expect((await engine.execute(proposal.proposalId)).status).toBe("rejected");
    await engine.review(proposal.proposalId, true);
    expect((await engine.execute(proposal.proposalId)).status).toBe("executed");
  });
  it("rejects invalid tool input", async () => {
    const proposalTool = createProposalTool(new InMemoryAuthorityEngine());
    await expect(proposalTool.execute({ type: "shell_command", target: "", rationale: "demo" }, {})).rejects.toThrow();
  });
});
