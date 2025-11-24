import pino from 'pino';

const base = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'production' ? undefined : { target: 'pino-pretty', options: { colorize: true } }
});

export function logger(module: string) {
  return {
    info: (msg: string, meta?: Record<string, unknown>) => base.info({ module, ...meta }, msg),
    error: (msg: string, meta?: Record<string, unknown>) => base.error({ module, ...meta }, msg),
    warn: (msg: string, meta?: Record<string, unknown>) => base.warn({ module, ...meta }, msg)
  };
}

