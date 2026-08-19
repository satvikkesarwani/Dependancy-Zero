import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { assertProjectOwner, ensureDemoWorkspace } from "./dependencyzeroDb";

function callerFor(user: { id: number } | null) {
  return appRouter.createCaller({ req: {} as never, res: {} as never, user: user as never });
}

describe("authenticated DependencyZero workspace API", () => {
  it("rejects unauthenticated workspace calls before returning project data", async () => {
    const workspace = await ensureDemoWorkspace();
    await expect(callerFor(null).dependencyZero.workspace.dashboard({ projectId: workspace.projectId }))
      .rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("allows the project owner and rejects a different authenticated identity", async () => {
    const workspace = await ensureDemoWorkspace();
    const dashboard = await callerFor({ id: workspace.actorId }).dependencyZero.workspace.dashboard({ projectId: workspace.projectId });
    expect(dashboard.project.id).toBe(workspace.projectId);
    await expect(assertProjectOwner(workspace.projectId, workspace.actorId + 999_999)).rejects.toThrow("Project not found or access is not permitted.");
  });
});
