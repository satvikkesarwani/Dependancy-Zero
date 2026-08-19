import { z } from "zod";
import { invokeLLM } from "./_core/llm";

const advisorResponseSchema = z.object({
  candidateVersion: z.string().min(1).max(120),
  rationale: z.string().min(20).max(700),
  limitations: z.array(z.string().min(5).max(220)).max(4),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
});

export type AdvisorContext = {
  packageName: string;
  installedVersion: string;
  advisoryId: string;
  title: string;
  affectedRange: string;
  fixedVersions: string;
  reachabilityVerdict: string;
  reachabilityExplanation: string;
  limitation: string;
};

export type GuardedAdvisorResult = {
  candidateVersion: string;
  rationale: string;
  limitations: string[];
  confidence: "HIGH" | "MEDIUM" | "LOW";
  source: "LLM_VALIDATED" | "DETERMINISTIC_FALLBACK";
};

export function allowedFixedVersions(value: string) {
  return value.split(/[,+\s]+/).map((version) => version.trim()).filter((version) => /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version));
}

export function constrainAdvisorResponse(raw: unknown, context: AdvisorContext): GuardedAdvisorResult {
  const allowed = allowedFixedVersions(context.fixedVersions);
  const fallbackVersion = allowed[0] ?? context.installedVersion;
  const fallback: GuardedAdvisorResult = {
    candidateVersion: fallbackVersion,
    rationale: `Deterministic fallback selected ${fallbackVersion} from the advisory fixed-version set. The candidate remains blocked until dependency resolution, lockfile validation, vulnerability recheck, tests, policy checks, and explicit human approval pass.`,
    limitations: ["The advisor is not authoritative. Package registry and project validation gates determine whether the candidate is eligible."],
    confidence: "LOW",
    source: "DETERMINISTIC_FALLBACK",
  };
  const parsed = advisorResponseSchema.safeParse(raw);
  if (!parsed.success || !allowed.includes(parsed.data.candidateVersion)) return fallback;
  return { ...parsed.data, source: "LLM_VALIDATED" };
}

export async function generateGuardedAdvisorCandidate(context: AdvisorContext): Promise<GuardedAdvisorResult> {
  const allowed = allowedFixedVersions(context.fixedVersions);
  if (allowed.length === 0) return constrainAdvisorResponse(null, context);
  try {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      reasoning: { effort: "low" },
      messages: [
        {
          role: "system",
          content: "You are DependencyZero's remediation advisor. You may only recommend one of the allowed fixed versions supplied in the user context. You cannot claim execution, registry verification, lockfile validation, test success, policy success, pull request delivery, or approval. Return concise JSON only.",
        },
        {
          role: "user",
          content: JSON.stringify({
            package: context.packageName,
            installedVersion: context.installedVersion,
            advisory: { id: context.advisoryId, title: context.title, affectedRange: context.affectedRange },
            allowedFixedVersions: allowed,
            evidence: { verdict: context.reachabilityVerdict, explanation: context.reachabilityExplanation, limitation: context.limitation },
          }),
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "dependencyzero_advisor_candidate",
          strict: true,
          schema: {
            type: "object",
            properties: {
              candidateVersion: { type: "string" },
              rationale: { type: "string" },
              limitations: { type: "array", items: { type: "string" }, maxItems: 4 },
              confidence: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"] },
            },
            required: ["candidateVersion", "rationale", "limitations", "confidence"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = response.choices[0]?.message.content;
    if (typeof content !== "string") return constrainAdvisorResponse(null, context);
    return constrainAdvisorResponse(JSON.parse(content), context);
  } catch {
    return constrainAdvisorResponse(null, context);
  }
}
