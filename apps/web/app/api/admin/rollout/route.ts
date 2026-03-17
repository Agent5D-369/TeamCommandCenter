import { createRolloutControlsService, prisma } from "@operator-inbox/db";
import { rolloutActionSchema } from "@operator-inbox/shared";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
  const dashboard = await createRolloutControlsService(prisma).getDashboard(tenantSlug);

  return Response.json({
    ok: true,
    dashboard
  });
}

export async function POST(request: Request) {
  const body = rolloutActionSchema.parse(await request.json());
  const service = createRolloutControlsService(prisma);

  if (body.action === "toggle_flag") {
    await service.updateFeatureFlag({
      tenantSlug: body.tenantSlug,
      key: body.key,
      enabled: body.enabled,
      actorUserId: body.actorUserId ?? null,
      ...(body.releaseChannel !== undefined ? { releaseChannel: body.releaseChannel } : {})
    });
  } else if (body.action === "save_release_metadata") {
    await service.saveReleaseMetadata({
      tenantSlug: body.tenantSlug,
      releaseChannel: body.releaseChannel,
      rolloutNotes: body.rolloutNotes,
      migrationNotes: body.migrationNotes,
      actorUserId: body.actorUserId ?? null
    });
  } else if (body.action === "create_candidate_config") {
    await service.createCandidateConfigVersion({
      tenantSlug: body.tenantSlug,
      notes: body.notes,
      actorUserId: body.actorUserId ?? null,
      ...(body.schemaVersion ? { schemaVersion: body.schemaVersion } : {})
    });
  } else if (body.action === "activate_config") {
    await service.activateConfigVersion({
      tenantSlug: body.tenantSlug,
      versionId: body.versionId,
      actorUserId: body.actorUserId ?? null
    });
  }

  const dashboard = await service.getDashboard(body.tenantSlug);

  return Response.json({
    ok: true,
    dashboard
  });
}
