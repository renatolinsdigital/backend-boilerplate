import { Controller, Get, HttpStatus, Logger, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { APP_VERSION, Public } from '../common';
import type { Environment } from '../config';
import { PrismaService } from '../prisma/prisma.service';

type DatabaseStatus = 'connected' | 'error';

const UPTIME_UNITS: ReadonlyArray<readonly [label: string, seconds: number]> = [
  ['d', 86_400],
  ['h', 3_600],
  ['m', 60],
  ['s', 1],
];

/** 90061 -> "1d 1h 1m 1s". Leading zero units are dropped, e.g. 61 -> "1m 1s". */
function formatUptime(totalSeconds: number): string {
  const parts: string[] = [];
  let remaining = Math.floor(totalSeconds);

  for (const [label, size] of UPTIME_UNITS) {
    const value = Math.floor(remaining / size);
    remaining %= size;

    if (value > 0 || parts.length > 0 || label === 's') {
      parts.push(`${value}${label}`);
    }
  }

  return parts.join(' ');
}

/**
 * Probes are public and never rate limited: an orchestrator calls them all day from one IP.
 *
 * - GET /health  liveness: the process is up. Checks no dependency, so a database outage does
 *                not make the platform restart a healthy API.
 * - GET /ready   readiness: the API can serve traffic (the database answers). 503 otherwise, so
 *                the platform stops routing requests to this instance without killing it.
 * - GET /        a human-friendly status page with uptime and environment.
 */
@Public()
@SkipThrottle()
@ApiTags('Health')
@Controller()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Liveness probe: the process is running' })
  @ApiResponse({
    status: 200,
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        version: { type: 'string', example: '1.0.0' },
      },
    },
  })
  liveness() {
    return { status: 'ok', version: APP_VERSION };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe: the database answers' })
  @ApiResponse({ status: 200, description: 'Ready to serve traffic' })
  @ApiResponse({ status: 503, description: 'Not ready: the database is unreachable' })
  async readiness(@Res({ passthrough: true }) response: Response) {
    const database = await this.checkDatabase();

    if (database !== 'connected') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return {
      status: database === 'connected' ? 'ready' : 'not_ready',
      services: { database },
    };
  }

  @Get()
  @ApiOperation({ summary: 'API status: uptime, version, environment and database' })
  @ApiResponse({
    status: 200,
    description: 'API and database are healthy',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        message: { type: 'string', example: 'BackEnd Boilerplate API is running' },
        timestamp: { type: 'string', example: '2026-02-15T12:00:00.000Z' },
        uptime: { type: 'string', example: '2d 5h 30m 15s' },
        version: { type: 'string', example: '1.0.0' },
        environment: { type: 'string', example: 'development' },
        services: {
          type: 'object',
          properties: {
            database: { type: 'string', example: 'connected' },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: 'The API is running but the database is unreachable (same body, status "error")',
  })
  async status(@Res({ passthrough: true }) response: Response) {
    const database = await this.checkDatabase();

    if (database !== 'connected') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return {
      status: database === 'connected' ? 'ok' : 'error',
      message: 'BackEnd Boilerplate API is running',
      timestamp: new Date().toISOString(),
      uptime: formatUptime(process.uptime()),
      version: APP_VERSION,
      environment: this.config.get('NODE_ENV', { infer: true }),
      services: { database },
    };
  }

  private async checkDatabase(): Promise<DatabaseStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'connected';
    } catch (error) {
      this.logger.error(
        'Database health check failed',
        error instanceof Error ? error.stack : String(error),
      );
      return 'error';
    }
  }
}
