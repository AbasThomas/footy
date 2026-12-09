import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.guard';
import { IsIn, IsInt, IsOptional, IsString, IsUrl, Max, Min } from 'class-validator';

class CreateSourceDto {
  @IsString() fixtureRef!: string; // canonical fixture id or DB id
  @IsString() label!: string;
  @IsIn(['HLS', 'DASH', 'EMBED', 'EXTERNAL']) type!: 'HLS' | 'DASH' | 'EMBED' | 'EXTERNAL';
  @IsUrl({ require_tld: false }) url!: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() quality?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsInt() @Min(0) @Max(1000) priority?: number;
  @IsOptional() @IsIn(['FREE', 'PREMIUM', 'PPV']) access?: 'FREE' | 'PREMIUM' | 'PPV';
  @IsOptional() @IsString() attribution?: string;
}

@Controller('streaming')
export class StreamingController {
  constructor(private prisma: PrismaService) {}

  private async resolveFixtureId(refOrId: string) {
    const fixture = await this.prisma.fixture.findFirst({
      where: { OR: [{ id: refOrId }, { ref: refOrId }] },
      select: { id: true },
    });
    if (!fixture) throw new NotFoundException('Fixture not found — sync matches first');
    return fixture.id;
  }

  /** Public: list active sources for a fixture (canonical ref or DB id). */
  @Get('fixtures/:fixtureId/sources')
  async sources(@Param('fixtureId') fixtureId: string) {
    try {
      const fixture = await this.prisma.fixture.findFirst({
        where: { OR: [{ id: fixtureId }, { ref: fixtureId }] },
        select: { id: true },
      });
      if (!fixture) return [];
      return await this.prisma.streamingSource.findMany({
        where: { fixtureId: fixture.id, status: 'ACTIVE' },
        orderBy: { priority: 'asc' },
      });
    } catch {
      return [];
    }
  }

  // ── Admin management ──────────────────────────────────────────────

  @Get('sources')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MODERATOR')
  list(@Query('fixtureId') fixtureId?: string, @Query('status') status?: string) {
    return this.prisma.streamingSource.findMany({
      where: {
        ...(fixtureId ? { fixture: { OR: [{ id: fixtureId }, { ref: fixtureId }] } } : {}),
        ...(status ? { status: status as never } : {}),
      },
      include: { fixture: { select: { ref: true } }, provider: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @Post('sources')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async create(@Body() dto: CreateSourceDto) {
    const fixtureId = await this.resolveFixtureId(dto.fixtureRef);
    return this.prisma.streamingSource.create({
      data: {
        fixtureId,
        label: dto.label,
        type: dto.type,
        url: dto.url,
        language: dto.language,
        quality: dto.quality,
        region: dto.region,
        priority: dto.priority ?? 100,
        access: dto.access ?? 'FREE',
        attribution: dto.attribution,
        status: 'ACTIVE',
      },
    });
  }

  @Patch('sources/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MODERATOR')
  update(
    @Param('id') id: string,
    @Body()
    dto: Partial<{
      label: string;
      url: string;
      status: 'ACTIVE' | 'DISABLED' | 'FAILING';
      priority: number;
      access: 'FREE' | 'PREMIUM' | 'PPV';
      language: string;
      quality: string;
      region: string;
      expiresAt: string;
    }>,
  ) {
    return this.prisma.streamingSource.update({
      where: { id },
      data: {
        ...dto,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });
  }

  @Delete('sources/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.prisma.streamingSource.delete({ where: { id } });
  }
}
