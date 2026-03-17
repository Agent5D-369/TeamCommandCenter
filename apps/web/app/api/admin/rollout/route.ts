import { createRolloutControlsService, prisma } from "@operator-inbox/db";
import { rolloutActionSchema } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const dashboard = await createRolloutControlsService(prisma).getDashboard(tenantSlug);

    return Response.json({
      ok: true,
      dashboard
    });
  } catch (error) {
    return jsonError(error, "admin.rollout.get");
  }
}

export async function POST(request: Request) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const body = await parseJsonBody(request, rolloutActionSchema);
    await requireTenantMembership(prisma, body.tenantSlug, session, ["admin"]);
    const service = createRolloutControlsService(prisma);

    if (body.action === "toggle_flag") {
      await service.updateFeatureFlag({
        tenantSlug: body.tenantSlug,
        key: body.key,
        enabled: body.enabled,
        actorUserId: session.userId,
        ...(body.releaseChannel !== undefined ? { releaseChannel: body.releaseChannel } : {})
      });
    } else if (body.action === "save_release_metadata") {
      await service.saveReleaseMetadata({
        tenantSlug: body.tenantSlug,
        releaseChannel: body.releaseChannel,
        rolloutNotes: body.rolloutNotes,
        migrationNotes: body.migrationNotes,
        actorUserId: session.userId
      });
    } else if (body.action === "create_candidate_config") {
      await service.createCandidateConfigVersion({
        tenantSlug: body.tenantSlug,
        notes: body.notes,
        actorUserId: session.userId,
        ...(body.schemaVersion ? { schemaVersion: body.schemaVersion } : {})
      });
    } else if (body.action === "activate_config") {
      await service.activateConfigVersion({
        tenantSlug: body.tenantSlug,
        versionId: body.versionId,
        actorUserId: session.userId
      });
    }

    const dashboard = await service.getDashboard(body.tenantSlug);

    return Response.json({
      ok: true,
      dashboard
    });
  } catch (error) {
    return jsonError(error, "admin.rollout.post");
  }
}
