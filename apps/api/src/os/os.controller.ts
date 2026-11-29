import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import type { Request } from "express";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { SessionAuthGuard } from "../auth/guards/session-auth.guard";
import { OrgMembershipGuard } from "../authorization/org-membership.guard";
import { PermissionsGuard } from "../authorization/permissions.guard";
import { RequirePermissions } from "../authorization/require-permissions.decorator";
import { ZodBodyPipe } from "../common/zod-body.pipe";
import type { AuthenticatedUser } from "../types/express";
import { OsAlertsService } from "./os-alerts.service";
import { OsApprovalsService } from "./os-approvals.service";
import { OsEntitiesService } from "./os-entities.service";
import { OsInboxService } from "./os-inbox.service";
import { OsService } from "./os.service";

const aiReviewSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED"]),
  note: z.string().max(2000).optional(),
});

const assignInboxSchema = z.object({
  assigneeUserId: z.string().uuid().nullable(),
});

const createEntitySchema = z.object({
  name: z.string().min(1).max(200),
  currency: z.string().min(3).max(3).optional(),
});

const updateEntitySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  currency: z.string().min(3).max(3).optional(),
  status: z.string().min(1).max(32).optional(),
});

@ApiTags("os")
@Controller()
export class OsController {
  constructor(
    private readonly os: OsService,
    private readonly approvals: OsApprovalsService,
    private readonly alerts: OsAlertsService,
    private readonly inbox: OsInboxService,
    private readonly entities: OsEntitiesService,
  ) {}

  @Get("organizations/:organizationId/os/status")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:read")
  async status(@Param("organizationId") organizationId: string) {
    const status = await this.os.getStatus(organizationId);
    return { status };
  }

  @Post("organizations/:organizationId/os/monitoring/pulse")
  @HttpCode(200)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async pulse(
    @Req() req: Request,
    @Param("organizationId") organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const pulse = await this.os.runMonitoringPulse({
      organizationId,
      requestedByUserId: user.id,
      reason: "manual",
      requestId: req.requestId,
    });
    if (pulse && typeof pulse === "object" && "tone" in pulse) {
      const snap = pulse as { tone: string; headline: string; snapshot?: unknown };
      await this.alerts.upsertFromPulse({
        organizationId,
        tone: snap.tone,
        headline: snap.headline,
        snapshot: snap.snapshot ?? snap,
      });
    }
    return { pulse };
  }

  @Get("organizations/:organizationId/os/approvals")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("xray:read")
  async listApprovals(@Param("organizationId", ParseUUIDPipe) organizationId: string) {
    return this.approvals.listPending(organizationId);
  }

  @Post("organizations/:organizationId/os/approvals/ai/:versionId/review")
  @HttpCode(200)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("xray:publish")
  async reviewAi(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Param("versionId", ParseUUIDPipe) versionId: string,
    @Body(new ZodBodyPipe(aiReviewSchema)) body: z.infer<typeof aiReviewSchema>,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const version = await this.approvals.reviewAiInterpretation({
      organizationId,
      versionId,
      decision: body.decision,
      note: body.note,
      actor,
      requestId: req.requestId,
    });
    return { version };
  }

  @Get("organizations/:organizationId/os/alerts")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:read")
  async listAlerts(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Query("unreadOnly") unreadOnly?: string,
  ) {
    const alerts = await this.alerts.list(organizationId, {
      unreadOnly: unreadOnly === "1" || unreadOnly === "true",
    });
    return { alerts };
  }

  @Post("organizations/:organizationId/os/alerts/:alertId/read")
  @HttpCode(200)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:read")
  async readAlert(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Param("alertId", ParseUUIDPipe) alertId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const alert = await this.alerts.markRead({ organizationId, alertId, actor });
    return { alert };
  }

  @Get("organizations/:organizationId/os/inbox")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:read")
  async listInbox(@Param("organizationId", ParseUUIDPipe) organizationId: string) {
    return { items: await this.inbox.list(organizationId) };
  }

  @Post("organizations/:organizationId/os/inbox/sync")
  @HttpCode(200)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async syncInbox(@Param("organizationId", ParseUUIDPipe) organizationId: string) {
    return this.inbox.syncFromWorkspace(organizationId);
  }

  @Patch("organizations/:organizationId/os/inbox/:itemId/assign")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async assignInbox(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body(new ZodBodyPipe(assignInboxSchema)) body: z.infer<typeof assignInboxSchema>,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const item = await this.inbox.assign({
      organizationId,
      itemId,
      assigneeUserId: body.assigneeUserId,
      actor,
    });
    return { item };
  }

  @Post("organizations/:organizationId/os/inbox/:itemId/complete")
  @HttpCode(200)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async completeInbox(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
  ) {
    const item = await this.inbox.complete({ organizationId, itemId });
    return { item };
  }

  @Get("organizations/:organizationId/os/entities")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:read")
  async listEntities(@Param("organizationId", ParseUUIDPipe) organizationId: string) {
    return { entities: await this.entities.list(organizationId) };
  }

  @Post("organizations/:organizationId/os/entities")
  @HttpCode(201)
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async createEntity(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Body(new ZodBodyPipe(createEntitySchema)) body: z.infer<typeof createEntitySchema>,
  ) {
    const entity = await this.entities.create({
      organizationId,
      name: body.name,
      currency: body.currency,
    });
    return { entity };
  }

  @Patch("organizations/:organizationId/os/entities/:entityId")
  @UseGuards(SessionAuthGuard, OrgMembershipGuard, PermissionsGuard)
  @RequirePermissions("org:update")
  async updateEntity(
    @Param("organizationId", ParseUUIDPipe) organizationId: string,
    @Param("entityId", ParseUUIDPipe) entityId: string,
    @Body(new ZodBodyPipe(updateEntitySchema)) body: z.infer<typeof updateEntitySchema>,
  ) {
    const entity = await this.entities.update({
      organizationId,
      entityId,
      ...body,
    });
    return { entity };
  }
}
