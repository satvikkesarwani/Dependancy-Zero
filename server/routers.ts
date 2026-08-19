import { COOKIE_NAME } from "@shared/const";
import { approveRemediationInputSchema, createRemediationInputSchema, ingestRepositoryInputSchema, startScanInputSchema } from "@shared/dependencyzero";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { assertFindingOwner, assertProjectOwner, assertRemediationOwner, correlateProjectAdvisories, createRemediationRun, decideRemediation, ensureDemoWorkspace, getAuditLog, getDashboard, getDependencyGraph, getFindingDetail, getInventory, ingestRepository, listFindings, listRemediations, startFixtureScan, verifyAuditIntegrity } from "./dependencyzeroDb";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  dependencyZero: router({
    bootstrapDemo: publicProcedure.query(() => ensureDemoWorkspace()),
    dashboard: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional() }).optional()).query(({ input }) => getDashboard(input?.projectId)),
    findings: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional(), status: z.string().optional(), verdict: z.string().optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() }).optional()).query(({ input }) => listFindings(input ?? {})),
    finding: publicProcedure.input(z.object({ findingId: z.number().int().positive() })).query(({ input }) => getFindingDetail(input.findingId)),
    inventory: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional(), quarantineStatus: z.enum(["CLEAR", "QUARANTINED", "REVIEW"]).optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() }).optional()).query(({ input }) => getInventory(input ?? {})),
    graph: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional() }).optional()).query(({ input }) => getDependencyGraph(input?.projectId)),
    remediations: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional(), status: z.enum(["PROPOSED", "VALIDATING", "AWAITING_APPROVAL", "REJECTED", "APPROVED", "DELIVERED"]).optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() }).optional()).query(({ input }) => listRemediations(input ?? {})),
    audit: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() }).optional()).query(({ input }) => getAuditLog(input ?? {})),
    auditIntegrity: publicProcedure.input(z.object({ projectId: z.number().int().positive().optional() }).optional()).query(({ input }) => verifyAuditIntegrity(input?.projectId)),
    ingestRepository: publicProcedure.input(ingestRepositoryInputSchema).mutation(async ({ input, ctx }) => ingestRepository({ ...input, actorId: ctx.user?.id })),
    correlateAdvisories: publicProcedure.input(z.object({ projectId: z.number().int().positive() })).mutation(async ({ input, ctx }) => correlateProjectAdvisories(input.projectId, ctx.user?.id)),
    startDemoScan: publicProcedure.input(startScanInputSchema).mutation(async ({ input, ctx }) => startFixtureScan(input.projectId, input.idempotencyKey, ctx.user?.id)),
    proposeRemediation: publicProcedure.input(createRemediationInputSchema).mutation(async ({ input, ctx }) => createRemediationRun(input.findingId, input.idempotencyKey, ctx.user?.id)),
    decideRemediation: publicProcedure.input(approveRemediationInputSchema).mutation(async ({ input, ctx }) => decideRemediation({ ...input, actorId: ctx.user?.id })),
    myWorkspace: protectedProcedure.query(({ ctx }) => ({ userId: ctx.user.id, mode: "authenticated" as const })),
    workspace: router({
      dashboard: protectedProcedure.input(z.object({ projectId: z.number().int().positive() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return getDashboard(input.projectId);
      }),
      findings: protectedProcedure.input(z.object({ projectId: z.number().int().positive(), status: z.string().optional(), verdict: z.string().optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return listFindings(input);
      }),
      finding: protectedProcedure.input(z.object({ findingId: z.number().int().positive() })).query(async ({ input, ctx }) => {
        await assertFindingOwner(input.findingId, ctx.user.id);
        return getFindingDetail(input.findingId);
      }),
      inventory: protectedProcedure.input(z.object({ projectId: z.number().int().positive(), quarantineStatus: z.enum(["CLEAR", "QUARANTINED", "REVIEW"]).optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return getInventory(input);
      }),
      graph: protectedProcedure.input(z.object({ projectId: z.number().int().positive() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return getDependencyGraph(input.projectId);
      }),
      remediations: protectedProcedure.input(z.object({ projectId: z.number().int().positive(), status: z.enum(["PROPOSED", "VALIDATING", "AWAITING_APPROVAL", "REJECTED", "APPROVED", "DELIVERED"]).optional(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return listRemediations(input);
      }),
      audit: protectedProcedure.input(z.object({ projectId: z.number().int().positive(), page: z.number().int().positive().optional(), pageSize: z.number().int().positive().max(100).optional() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return getAuditLog(input);
      }),
      auditIntegrity: protectedProcedure.input(z.object({ projectId: z.number().int().positive() })).query(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return verifyAuditIntegrity(input.projectId);
      }),
      ingestRepository: protectedProcedure.input(ingestRepositoryInputSchema).mutation(async ({ input, ctx }) => ingestRepository({ ...input, actorId: ctx.user.id })),
      correlateAdvisories: protectedProcedure.input(z.object({ projectId: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
        await assertProjectOwner(input.projectId, ctx.user.id);
        return correlateProjectAdvisories(input.projectId, ctx.user.id);
      }),
      proposeRemediation: protectedProcedure.input(createRemediationInputSchema).mutation(async ({ input, ctx }) => {
        await assertFindingOwner(input.findingId, ctx.user.id);
        return createRemediationRun(input.findingId, input.idempotencyKey, ctx.user.id);
      }),
      decideRemediation: protectedProcedure.input(approveRemediationInputSchema).mutation(async ({ input, ctx }) => {
        await assertRemediationOwner(input.remediationRunId, ctx.user.id);
        return decideRemediation({ ...input, actorId: ctx.user.id });
      }),
    }),
  }),
});

export type AppRouter = typeof appRouter;
