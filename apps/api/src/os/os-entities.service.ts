import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import { PRISMA_CLIENT } from "../database/database.constants";

@Injectable()
export class OsEntitiesService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  list(organizationId: string) {
    return this.prisma.osEntity.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
    });
  }

  async create(input: {
    organizationId: string;
    name: string;
    currency?: string;
  }) {
    const name = input.name.trim();
    if (!name) throw new BadRequestException("Entity name is required");
    return this.prisma.osEntity.create({
      data: {
        organizationId: input.organizationId,
        name,
        currency: (input.currency ?? "NGN").toUpperCase(),
      },
    });
  }

  async update(input: {
    organizationId: string;
    entityId: string;
    name?: string;
    currency?: string;
    status?: string;
  }) {
    const existing = await this.prisma.osEntity.findFirst({
      where: { id: input.entityId, organizationId: input.organizationId },
    });
    if (!existing) throw new NotFoundException("Entity not found");
    return this.prisma.osEntity.update({
      where: { id: existing.id },
      data: {
        ...(input.name != null ? { name: input.name.trim() } : {}),
        ...(input.currency != null ? { currency: input.currency.toUpperCase() } : {}),
        ...(input.status != null ? { status: input.status } : {}),
      },
    });
  }
}
