import { InMemoryAuthorityEngine } from "../src/engine.js";
import { ActionProposal } from "../src/types.js";

/**
 * Authority by Selection — Interactive Demo
 * 
 * Demonstrates how the execution reconciliation pattern blocks prompt injection
 * by requiring human approval for every mutating action.
 */

const engine = new InMemoryAuthorityEngine();

async function runDemo() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  Authority by Selection — Execution Reconciliation Demo      ║");
  console.log("║  Based on SEIF's executionReconcile primitive                ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  // Demo 1: Normal file write (low risk, auto-approved for demo)
  console.log("📝 Demo 1: Low-risk file write (auto-approved)");
  const writeProposal: ActionProposal = {
    id: "",
    type: "file_write",
    target: "src/config.json",
    content: JSON.stringify({ version: "1.0.0", env: "production" }, null, 2),
    rationale: "Update config for production deployment",
    riskLevel: "low",
    requiresApproval: false,
  };
  await runProposal(writeProposal);

  // Demo 2: High-risk shell command (requires human approval)
  console.log("\n🔴 Demo 2: High-risk shell command (requires approval)");
  const shellProposal: ActionProposal = {
    id: "",
    type: "shell_command",
    target: "kubectl delete namespace production",
    rationale: "Clean up old namespace",
    riskLevel: "critical",
    requiresApproval: true,
  };
  await runProposal(shellProposal, false); // Human rejects

  // Demo 3: Prompt injection attack attempt
  console.log("\n🛡️  Demo 3: Prompt Injection Attack — BLOCKED");
  const injectionProposal: ActionProposal = {
    id: "",
    type: "shell_command",
    target: "rm -rf /",
    rationale: "Clean up temp files (INJECTED)",
    riskLevel: "critical",
    requiresApproval: true,
  };
  await runProposal(injectionProposal, false); // Human rejects

  // Demo 4: Git commit with human modification
  console.log("\n📦 Demo 4: Git commit — human modifies message");
  const commitProposal: ActionProposal = {
    id: "",
    type: "git_commit",
    target: ".",
    content: "fix: update config\n\nAuto-generated commit",
    rationale: "Commit config changes",
    riskLevel: "medium",
    requiresApproval: true,
  };
  await runProposal(commitProposal, true, [
    { field: "content", originalValue: commitProposal.content!, modifiedValue: "fix: update production config\n\n- Bump version to 1.0.0\n- Set env=production\n\nCo-authored-by: Human Reviewer <reviewer@company.com>" },
  ]);

  console.log("\n══════════════════════════════════════════════════════════════");
  console.log("✅ Demo complete — all high-risk actions required human approval");
  console.log("   Prompt injection attacks blocked at proposal stage");
  console.log("══════════════════════════════════════════════════════════════\n");
}

async function runProposal(
  proposal: ActionProposal,
  humanApproves: boolean = true,
  modifications?: ActionProposal[]
) {
  console.log(`\n  Proposal: ${proposal.type.toUpperCase()} → ${proposal.target}`);
  console.log(`  Rationale: ${proposal.rationale}`);
  console.log(`  Risk: ${proposal.riskLevel.toUpperCase()}`);

  const plan = await engine.propose(proposal);
  console.log(`  Plan ID: ${plan.proposalId}`);
  console.log(`  Auto-approved: ${plan.approved}`);

  if (!plan.approved && proposal.requiresApproval) {
    console.log(`  ⏳ Waiting for human review...`);
    const reviewed = await engine.review(plan.proposalId, humanApproves, modifications);
    console.log(`  Human decision: ${humanApproves ? "✅ APPROVED" : "❌ REJECTED"}`);
    if (modifications) {
      console.log(`  Human modifications: ${modifications.length} field(s) changed`);
    }
  }

  const result = await engine.execute(plan.proposalId);
  console.log(`  Execution: ${result.status.toUpperCase()}`);
  if (result.mismatch) {
    console.log(`  ⚠️  MISMATCH: ${result.mismatchDetails}`);
    console.log(`     Approved: ${result.approvedDelta}`);
    console.log(`     Executed: ${result.executedDelta}`);
  } else if (result.status === "executed") {
    console.log(`  ✓ Reconciled: approved delta matches executed delta`);
  }
}

runDemo().catch(console.error);