CREATE TABLE `advisories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`externalId` varchar(160) NOT NULL,
	`title` varchar(500) NOT NULL,
	`severity` varchar(32) NOT NULL,
	`affectedRange` text NOT NULL,
	`fixedVersions` text NOT NULL,
	`source` varchar(32) NOT NULL,
	`sourceUrl` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `advisories_id` PRIMARY KEY(`id`),
	CONSTRAINT `advisories_externalId_unique` UNIQUE(`externalId`)
);
--> statement-breakpoint
CREATE TABLE `approvalDecisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`remediationRunId` int NOT NULL,
	`approverId` int NOT NULL,
	`decision` enum('APPROVE','REJECT','REQUEST_ANOTHER_CANDIDATE') NOT NULL,
	`reason` text,
	`idempotencyKey` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `approvalDecisions_id` PRIMARY KEY(`id`),
	CONSTRAINT `approvalDecisions_idempotencyKey_unique` UNIQUE(`idempotencyKey`)
);
--> statement-breakpoint
CREATE TABLE `auditEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`actorId` int,
	`eventType` varchar(128) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` int NOT NULL,
	`payloadJson` json NOT NULL,
	`payloadHash` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auditEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dependencyEdges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`fromPackageId` int,
	`toPackageId` int NOT NULL,
	`pathToRoot` text NOT NULL,
	`depth` int NOT NULL,
	`isDirect` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `dependencyEdges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `findings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scanId` int NOT NULL,
	`projectId` int NOT NULL,
	`packageId` int NOT NULL,
	`advisoryId` int NOT NULL,
	`status` enum('ACTIONABLE','REVIEW','MONITOR','RESOLVED') NOT NULL,
	`reachabilityVerdict` enum('REACHABLE','POTENTIALLY_REACHABLE','UNREACHABLE','UNKNOWN') NOT NULL,
	`confidence` enum('HIGH','MEDIUM','LOW') NOT NULL,
	`method` varchar(255) NOT NULL,
	`reachabilityExplanation` text NOT NULL,
	`limitation` text NOT NULL,
	`reasonTraceJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `findings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `packages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`version` varchar(120) NOT NULL,
	`source` varchar(64) NOT NULL,
	`license` varchar(160),
	`isDirect` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `packages_id` PRIMARY KEY(`id`),
	CONSTRAINT `packages_project_name_version_unique` UNIQUE(`projectId`,`name`,`version`)
);
--> statement-breakpoint
CREATE TABLE `pullRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`remediationRunId` int NOT NULL,
	`provider` varchar(64) NOT NULL,
	`url` varchar(500) NOT NULL,
	`status` enum('SIMULATED','OPEN','MERGED','FAILED') NOT NULL,
	`commitSha` varchar(80),
	`checksJson` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pullRequests_id` PRIMARY KEY(`id`),
	CONSTRAINT `pullRequests_remediationRunId_unique` UNIQUE(`remediationRunId`)
);
--> statement-breakpoint
CREATE TABLE `remediationRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`findingId` int NOT NULL,
	`initiatedById` int NOT NULL,
	`idempotencyKey` varchar(128) NOT NULL,
	`currentVersion` varchar(120) NOT NULL,
	`candidateVersion` varchar(120) NOT NULL,
	`rationale` text NOT NULL,
	`status` enum('PROPOSED','VALIDATING','AWAITING_APPROVAL','REJECTED','APPROVED','DELIVERED') NOT NULL DEFAULT 'PROPOSED',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `remediationRuns_id` PRIMARY KEY(`id`),
	CONSTRAINT `remediationRuns_finding_idempotency_unique` UNIQUE(`findingId`,`idempotencyKey`)
);
--> statement-breakpoint
CREATE TABLE `runtimeEvidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`findingId` int NOT NULL,
	`workload` varchar(255) NOT NULL,
	`executionStatus` enum('OBSERVED','NOT_OBSERVED','NOT_AVAILABLE','FAILED') NOT NULL,
	`observedSymbolsJson` json NOT NULL,
	`limitation` text NOT NULL,
	`traceUri` varchar(500),
	`collectedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `runtimeEvidence_id` PRIMARY KEY(`id`),
	CONSTRAINT `runtimeEvidence_finding_unique` UNIQUE(`findingId`)
);
--> statement-breakpoint
CREATE TABLE `scans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`idempotencyKey` varchar(128) NOT NULL,
	`sourceType` enum('GITHUB_URL','FIXTURE_ZIP') NOT NULL,
	`sourceUrl` varchar(500),
	`commitSha` varchar(80) NOT NULL,
	`status` enum('QUEUED','RUNNING','SUCCEEDED','FAILED') NOT NULL DEFAULT 'QUEUED',
	`summaryJson` json,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scans_id` PRIMARY KEY(`id`),
	CONSTRAINT `scans_project_idempotency_unique` UNIQUE(`projectId`,`idempotencyKey`)
);
--> statement-breakpoint
CREATE TABLE `securityProjects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`name` varchar(160) NOT NULL,
	`repositoryUrl` varchar(500) NOT NULL,
	`defaultBranch` varchar(160) NOT NULL DEFAULT 'main',
	`ecosystem` varchar(32) NOT NULL DEFAULT 'npm',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `securityProjects_id` PRIMARY KEY(`id`),
	CONSTRAINT `securityProjects_owner_repo_unique` UNIQUE(`ownerId`,`repositoryUrl`)
);
--> statement-breakpoint
CREATE TABLE `validationGates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`remediationRunId` int NOT NULL,
	`gateName` enum('CANDIDATE_PROPOSED','VERSION_EXISTS','REGISTRY_METADATA_VALID','DEPENDENCY_GRAPH_RESOLVES','LOCKFILE_VALID','VULNERABILITY_RESOLVED','TESTS_PASS','POLICY_SATISFIED','HUMAN_APPROVAL','VERIFIED_PR_DELIVERY') NOT NULL,
	`gateOrder` int NOT NULL,
	`status` enum('PENDING','PASSED','FAILED','BLOCKED') NOT NULL DEFAULT 'PENDING',
	`reason` text NOT NULL,
	`evidenceJson` json,
	`evaluatedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `validationGates_id` PRIMARY KEY(`id`),
	CONSTRAINT `validationGates_run_order_unique` UNIQUE(`remediationRunId`,`gateOrder`)
);
--> statement-breakpoint
ALTER TABLE `approvalDecisions` ADD CONSTRAINT `approvalDecisions_remediationRunId_remediationRuns_id_fk` FOREIGN KEY (`remediationRunId`) REFERENCES `remediationRuns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `approvalDecisions` ADD CONSTRAINT `approvalDecisions_approverId_users_id_fk` FOREIGN KEY (`approverId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auditEvents` ADD CONSTRAINT `auditEvents_projectId_securityProjects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `securityProjects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auditEvents` ADD CONSTRAINT `auditEvents_actorId_users_id_fk` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dependencyEdges` ADD CONSTRAINT `dependencyEdges_projectId_securityProjects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `securityProjects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dependencyEdges` ADD CONSTRAINT `dependencyEdges_fromPackageId_packages_id_fk` FOREIGN KEY (`fromPackageId`) REFERENCES `packages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dependencyEdges` ADD CONSTRAINT `dependencyEdges_toPackageId_packages_id_fk` FOREIGN KEY (`toPackageId`) REFERENCES `packages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `findings` ADD CONSTRAINT `findings_scanId_scans_id_fk` FOREIGN KEY (`scanId`) REFERENCES `scans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `findings` ADD CONSTRAINT `findings_projectId_securityProjects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `securityProjects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `findings` ADD CONSTRAINT `findings_packageId_packages_id_fk` FOREIGN KEY (`packageId`) REFERENCES `packages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `findings` ADD CONSTRAINT `findings_advisoryId_advisories_id_fk` FOREIGN KEY (`advisoryId`) REFERENCES `advisories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `packages` ADD CONSTRAINT `packages_projectId_securityProjects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `securityProjects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pullRequests` ADD CONSTRAINT `pullRequests_remediationRunId_remediationRuns_id_fk` FOREIGN KEY (`remediationRunId`) REFERENCES `remediationRuns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `remediationRuns` ADD CONSTRAINT `remediationRuns_findingId_findings_id_fk` FOREIGN KEY (`findingId`) REFERENCES `findings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `remediationRuns` ADD CONSTRAINT `remediationRuns_initiatedById_users_id_fk` FOREIGN KEY (`initiatedById`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `runtimeEvidence` ADD CONSTRAINT `runtimeEvidence_findingId_findings_id_fk` FOREIGN KEY (`findingId`) REFERENCES `findings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scans` ADD CONSTRAINT `scans_projectId_securityProjects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `securityProjects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `securityProjects` ADD CONSTRAINT `securityProjects_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `validationGates` ADD CONSTRAINT `validationGates_remediationRunId_remediationRuns_id_fk` FOREIGN KEY (`remediationRunId`) REFERENCES `remediationRuns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `auditEvents_project_created_idx` ON `auditEvents` (`projectId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `auditEvents_entity_idx` ON `auditEvents` (`entityType`,`entityId`);--> statement-breakpoint
CREATE INDEX `dependencyEdges_project_to_idx` ON `dependencyEdges` (`projectId`,`toPackageId`);--> statement-breakpoint
CREATE INDEX `findings_project_status_idx` ON `findings` (`projectId`,`status`);--> statement-breakpoint
CREATE INDEX `findings_project_verdict_idx` ON `findings` (`projectId`,`reachabilityVerdict`);--> statement-breakpoint
CREATE INDEX `packages_project_name_idx` ON `packages` (`projectId`,`name`);--> statement-breakpoint
CREATE INDEX `remediationRuns_finding_status_idx` ON `remediationRuns` (`findingId`,`status`);--> statement-breakpoint
CREATE INDEX `scans_project_created_idx` ON `scans` (`projectId`,`createdAt`);