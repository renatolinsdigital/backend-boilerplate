import { Controller, Get, HttpStatus, Logger, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { APP_VERSION, Public } from './common';
import type { Environment } from './config';
import { PrismaService } from './prisma/prisma.service';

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

@Public()
@ApiTags('Health')
@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'API health check' })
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
  async getHealthStatus(@Res({ passthrough: true }) response: Response) {
    const database = await this.checkDatabase();

    // Non-2xx lets load balancers and orchestrators detect an unhealthy instance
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
