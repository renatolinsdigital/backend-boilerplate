# Logging

Winston-based logging with daily rotation and multiple log levels.

## Features

- **Log Levels:** error, warn, info, debug (debug files only outside production)
- **Daily Rotation:** Separate folders per day in `logs/YYYY-MM-DD/`
- **Separate Files:** application.log, error.log, debug.log
- **JSON Format:** Structured logs for parsing
- **Console:** Colorized output (NestJS bootstrap logs filtered)

## Log Files

```
logs/YYYY-MM-DD/
├── application.log (all logs, info+)
├── error.log       (errors only)
└── debug.log       (debug, dev only)
```

**Retention:** Errors 30d, application 14d, debug 7d  
**Max size:** 20MB (auto-rotate/compress)

## Usage

`main.ts` installs Winston as Nest's logger (`app.useLogger(...)`), so use Nest's `Logger`; its output goes through Winston to the console and the files:

```typescript
import { Logger } from '@nestjs/common';

export class MyService {
  private readonly logger = new Logger(MyService.name);

  doWork() {
    this.logger.log('Something happened');
    this.logger.warn('Something odd happened');
    this.logger.error('Something failed', error.stack);
    this.logger.debug('Details for developers');
  }
}
```

The class name passed to `Logger` is stored as the log `context`. Need the raw Winston logger (for structured metadata)? Inject it with `@Inject(WINSTON_MODULE_PROVIDER) private readonly logger: winston.Logger`.

## Configuration

**Location:** `src/common/logger/logger.config.ts` (built from validated config, so importing it has no side effects)  
**Environment:** `NODE_ENV` (production disables debug logs and files) and `LOG_LEVEL` (error, warn, info, http, verbose, debug, silly)  
**Console Filter:** NestJS bootstrap logs hidden in console, saved to files

## Best Practices

- Create a `Logger` per class so every entry has a `context`
- Use correct level: error (exceptions), warn (client errors), info/log (events), debug (details)
- Never log passwords, tokens, or personal data (log user ids rather than emails)
- Unexpected errors are logged by the global exception filter, so you rarely need to log and rethrow
