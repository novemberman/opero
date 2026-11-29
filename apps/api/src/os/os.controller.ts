import { Controller, Get, HttpCode, Param, Post, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { SessionAuthGuard } from "../auth/guards/session-auth.guard";
import { OrgMembershipGuard } from "../authorization/org-membership.guard";
import { PermissionsGuard } from "../authorization/permissions.guard";
import { RequirePermissions } from "../authorization/require-permissions.decorator";
import type { AuthenticatedUser } from "../types/express";
import { OsService } from "./os.service";

@ApiTags("os")
@Controller()
export class OsController {
  constructor(private readonly os: OsService) {}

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
    return { pulse };
  }
}
