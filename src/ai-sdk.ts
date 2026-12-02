import { tool } from "ai";
import { z } from "zod";
import type { AuthorityEngine } from "./types.js";

/** Creates a proposal only. Review and simulated execution remain outside the model's tool. */
export function createProposalTool(engine: AuthorityEngine) {
  return tool({
    description: "Submit an action for human review. This tool does not run commands or modify files.",
    parameters: z.object({
      type: z.enum(["file_write", "file_edit", "file_delete", "shell_command", "git_commit"]),
      target: z.string().min(1),
      content: z.string().optional(),
      diff: z.string().optional(),
      rationale: z.string().min(1),
    }),
    execute: async (args) => {
      const input = z.object({
        type: z.enum(["file_write", "file_edit", "file_delete", "shell_command", "git_commit"]),
        target: z.string().min(1), content: z.string().optional(), diff: z.string().optional(), rationale: z.string().min(1),
      }).parse(args);
      const plan = await engine.propose({ ...input, id: "", riskLevel: "high", requiresApproval: true });
      return { proposalId: plan.proposalId, status: "pending_review" as const };
    },
  });
}
