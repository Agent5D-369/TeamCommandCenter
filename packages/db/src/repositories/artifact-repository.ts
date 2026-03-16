import type { Prisma, PrismaClient } from "@prisma/client";
import type { Artifact } from "@operator-inbox/shared";
import { mapArtifact } from "../mappers";

type CreateArtifactInput = {
  tenantId: string;
  interactionId?: string | null;
  sourceId?: string | null;
  mailboxId?: string | null;
  kind: Artifact["kind"];
  status?: Artifact["status"];
  storageKey?: string | null;
  publicUrl?: string | null;
  contentType?: string | null;
  fileName?: string | null;
  sizeBytes?: number | null;
  sha256?: string | null;
  sourceExcerpt?: string | null;
  transcriptText?: string | null;
  metadataJson?: Record<string, unknown>;
};

export function createArtifactRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async create(input: CreateArtifactInput): Promise<Artifact> {
      const artifact = await prisma.artifact.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId ?? null,
          sourceId: input.sourceId ?? null,
          mailboxId: input.mailboxId ?? null,
          kind: input.kind,
          status: input.status ?? "available",
          storageKey: input.storageKey ?? null,
          publicUrl: input.publicUrl ?? null,
          contentType: input.contentType ?? null,
          fileName: input.fileName ?? null,
          sizeBytes: input.sizeBytes ?? null,
          sha256: input.sha256 ?? null,
          sourceExcerpt: input.sourceExcerpt ?? null,
          transcriptText: input.transcriptText ?? null,
          metadataJson: toJson(input.metadataJson ?? {})
        }
      });

      return mapArtifact(artifact);
    },

    async listForInteraction(interactionId: string): Promise<Artifact[]> {
      const artifacts = await prisma.artifact.findMany({
        where: {
          interactionId,
          deletedAt: null
        },
        orderBy: {
          createdAt: "asc"
        }
      });

      return artifacts.map(mapArtifact);
    }
  };
}
