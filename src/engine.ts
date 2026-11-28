import {
  ActionProposal,
  ExecutionPlan,
  ReconciliationResult,
  AuthorityEngine,
  ActionProposalSchema,
  ExecutionPlanSchema,
  ReconciliationResultSchema,
  requiresHumanApproval,
} from "./types.js";

/**
 * In-memory implementation of AuthorityEngine for demonstration.
 * Production would persist to DB with audit trail.
 */
export class InMemoryAuthorityEngine implements AuthorityEngine {
  private proposals = new Map<string, ActionProposal>();
  private plans = new Map<string, ExecutionPlan>();
  private results = new Map<string, ReconciliationResult>();

  private generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  async propose(action: ActionProposal): Promise<ExecutionPlan> {
    const validated = ActionProposalSchema.parse(action);
    const proposalId = this.generateId("prop");
    const planId = this.generateId("plan");

    const proposalWithId = { ...validated, id: proposalId };
    this.proposals.set(proposalId, proposalWithId);

    const plan: ExecutionPlan = {
      proposalId,
      approved: false,
      approvedBy: undefined,
      approvedAt: undefined,
      modifications: undefined,
    };

    this.plans.set(planId, plan);

    // Auto-approve low-risk, non-mutating actions for demo
    if (!requiresHumanApproval(proposalWithId)) {
      return this.review(proposalId, true);
    }

    return plan;
  }

  async review(
    proposalId: string,
    approved: boolean,
    modifications?: ExecutionPlan["modifications"]
  ): Promise<ExecutionPlan> {
    // Find plan by proposalId
    let plan: ExecutionPlan | undefined;
    let planId: string | undefined;
    for (const [id, p] of this.plans.entries()) {
      if (p.proposalId === proposalId) {
        plan = p;
        planId = id;
        break;
      }
    }
    if (!plan || !planId) throw new Error(`Plan for proposal ${proposalId} not found`);

    const updatedPlan: ExecutionPlan = {
      ...plan,
      approved,
      approvedBy: approved ? "human-reviewer" : undefined,
      approvedAt: approved ? new Date().toISOString() : undefined,
      modifications,
    };

    this.plans.set(planId, updatedPlan);
    return updatedPlan;
  }

  async execute(proposalId: string): Promise<ReconciliationResult> {
    // Find plan by proposalId
    let plan: ExecutionPlan | undefined;
    for (const p of this.plans.values()) {
      if (p.proposalId === proposalId) {
        plan = p;
        break;
      }
    }
    if (!plan) throw new Error(`Plan for proposal ${proposalId} not found`);

    if (!plan.approved) {
      const result: ReconciliationResult = {
        proposalId,
        status: "rejected",
        mismatch: false,
      };
      this.results.set(proposalId, result);
      return result;
    }

    const proposal = this.proposals.get(proposalId);
    if (!proposal) throw new Error(`Proposal ${proposalId} not found`);

    // Simulate execution — in reality this would call the actual tool
    const executedDelta = this.simulateExecution(proposal);

    // The approved delta is what the human approved (with any modifications)
    const approvedDelta = this.computeApprovedDelta(proposal, plan.modifications);

    const reconciled = this.reconcile(plan.proposalId, approvedDelta, executedDelta);

    const result: ReconciliationResult = {
      proposalId,
      status: reconciled.mismatch ? "failed" : "executed",
      approvedDelta,
      executedDelta,
      mismatch: reconciled.mismatch,
      mismatchDetails: reconciled.mismatchDetails,
    };

    this.results.set(proposalId, result);
    return result;
  }

  reconcile(
    proposalId: string,
    approvedDelta: string,
    executedDelta: string
  ): ReconciliationResult {
    const mismatch = approvedDelta !== executedDelta;
    return {
      proposalId,
      status: mismatch ? "failed" : "executed",
      approvedDelta,
      executedDelta,
      mismatch,
      mismatchDetails: mismatch
        ? `Byte-level mismatch: approved ${approvedDelta.length} chars, executed ${executedDelta.length} chars`
        : undefined,
    };
  }

  private simulateExecution(proposal: ActionProposal): string {
    // Simulate what would actually happen
    switch (proposal.type) {
      case "file_write":
        return `WRITE:${proposal.target}:${proposal.content?.length ?? 0}bytes`;
      case "file_edit":
        return `EDIT:${proposal.target}:${proposal.diff?.length ?? 0}chars`;
      case "file_delete":
        return `DELETE:${proposal.target}`;
      case "shell_command":
        return `SHELL:${proposal.target}`;
      case "git_commit":
        return `COMMIT:${proposal.content ?? "empty"}`;
      default:
        return `UNKNOWN:${proposal.target}`;
    }
  }

  private computeApprovedDelta(
    proposal: ActionProposal,
    modifications?: ExecutionPlan["modifications"]
  ): string {
    if (!modifications || modifications.length === 0) {
      return this.simulateExecution(proposal);
    }

    // Apply human modifications to the proposal
    const modified: ActionProposal = { ...proposal };
    for (const mod of modifications) {
      if (mod.field in modified) {
        const key = mod.field as keyof ActionProposal;
        if (typeof modified[key] === "string") {
          (modified as any)[mod.field] = mod.modifiedValue;
        }
      }
    }
    return this.simulateExecution(modified);
  }

  // Query methods for demo/inspection
  getPlan(planId: string): ExecutionPlan | undefined {
    return this.plans.get(planId);
  }

  getResult(planId: string): ReconciliationResult | undefined {
    return this.results.get(planId);
  }

  getAllPlans(): ExecutionPlan[] {
    return Array.from(this.plans.values());
  }
}

/**
 * Factory for creating engines with different policies
 */
export function createAuthorityEngine(options?: {
  autoApproveLowRisk?: boolean;
}): AuthorityEngine {
  return new InMemoryAuthorityEngine();
}