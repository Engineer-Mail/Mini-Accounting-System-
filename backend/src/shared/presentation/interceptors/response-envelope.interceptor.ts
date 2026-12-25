import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import type { RequestWithId } from './request-id.interceptor.js';

function isEnveloped(
  value: unknown,
): value is { data: unknown; meta?: Record<string, unknown> } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'data' in value &&
    !Array.isArray(value)
  );
}

/**
 * Wraps controller return values in the canonical API envelope (ADR-004):
 * { data, meta: { requestId, ... } }
 */
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithId>();
    const requestId = request.requestId ?? 'unknown';

    return next.handle().pipe(
      map((payload: unknown) => {
        if (payload instanceof StreamableFile) {
          return payload;
        }
        if (payload === undefined || payload === null) {
          return { data: null, meta: { requestId } };
        }
        if (isEnveloped(payload)) {
          return {
            data: payload.data,
            meta: { ...(payload.meta ?? {}), requestId },
          };
        }
        return {
          data: payload,
          meta: { requestId },
        };
      }),
    );
  }
}
