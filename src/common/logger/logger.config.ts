import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { utilities as nestWinstonModuleUtilities } from 'nest-winston';
import type { WinstonModuleOptions } from 'nest-winston';

const LOG_DIR = 'logs';

// NestJS bootstrap contexts that are too noisy for the console (still written to files)
const IGNORED_CONSOLE_CONTEXTS = [
  'InstanceLoader',
  'RoutesResolver',
  'RouterExplorer',
  'NestFactory',
  'NestApplication',
];

// JSON format for log files
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json(),
);

const ignoreNestBootstrapLogs = winston.format((info) =>
  typeof info.context === 'string' && IGNORED_CONSOLE_CONTEXTS.includes(info.context)
    ? false
    : info,
);

// Colorized, readable format for the console
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.ms(),
  ignoreNestBootstrapLogs(),
  nestWinstonModuleUtilities.format.nestLike('BackEnd Boilerplate', {
    colors: true,
    prettyPrint: true,
  }),
);

function createFileTransport(name: string, level: string, maxFiles: string): DailyRotateFile {
  return new DailyRotateFile({
    filename: `${LOG_DIR}/%DATE%/${name}.log`,
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles,
    format: fileFormat,
    level,
    auditFile: `${LOG_DIR}/${name}-audit.json`,
  });
}

export interface LoggerSettings {
  nodeEnv: string;
  logLevel?: string | undefined;
}

/**
 * Built from validated configuration (not process.env) and only when the module is
 * initialised, so importing this file has no side effects (no log files are opened).
 */
export function createWinstonOptions({ nodeEnv, logLevel }: LoggerSettings): WinstonModuleOptions {
  const isProduction = nodeEnv === 'production';
  const defaultLevel = isProduction ? 'info' : 'debug';

  return {
    transports: [
      new winston.transports.Console({ format: consoleFormat, level: defaultLevel }),
      createFileTransport('application', 'info', '14d'),
      createFileTransport('error', 'error', '30d'),
      // Debug logs only outside production
      ...(isProduction ? [] : [createFileTransport('debug', 'debug', '7d')]),
    ],
    // Winston will not exit on handled exceptions
    exitOnError: false,
    level: logLevel ?? defaultLevel,
    defaultMeta: {
      service: 'backend-boilerplate',
      environment: nodeEnv,
    },
  };
}
