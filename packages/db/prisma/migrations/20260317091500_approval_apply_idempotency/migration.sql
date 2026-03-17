CREATE UNIQUE INDEX "Task_proposalItemId_key"
ON "Task" ("proposalItemId")
WHERE "proposalItemId" IS NOT NULL;

CREATE UNIQUE INDEX "Decision_proposalItemId_key"
ON "Decision" ("proposalItemId")
WHERE "proposalItemId" IS NOT NULL;

CREATE UNIQUE INDEX "DraftReply_proposalId_key"
ON "DraftReply" ("proposalId")
WHERE "proposalId" IS NOT NULL;
