import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { DomainError, ErrorCode } from '../../domain/errors/domain.error.js';
import type { RequestWithId } from '../interceptors/request-id.interceptor.js';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const requestId = request.requestId ?? 'unknown';

    if (exception instanceof DomainError) {
      response.status(exception.statusCode).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
          requestId,
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      let code: string = ErrorCode.INTERNAL_ERROR;
      if (status === HttpStatus.BAD_REQUEST) code = ErrorCode.VALIDATION_ERROR;
      else if (status === HttpStatus.UNAUTHORIZED) code = ErrorCode.UNAUTHORIZED;
      else if (status === HttpStatus.FORBIDDEN) code = ErrorCode.PERMISSION_DENIED;
      else if (status === HttpStatus.NOT_FOUND) code = ErrorCode.RESOURCE_NOT_FOUND;

      const message =
        typeof body === 'string'
          ? body
          : typeof body === 'object' && body !== null && 'message' in body
            ? Array.isArray((body as { message: unknown }).message)
              ? 'يرجى تصحيح البيانات المدخلة'
              : String((body as { message: unknown }).message)
            : exception.message;

      const details =
        typeof body === 'object' &&
        body !== null &&
        'message' in body &&
        Array.isArray((body as { message: unknown }).message)
          ? { issues: (body as { message: string[] }).message }
          : {};

      response.status(status).json({
        error: {
          code,
          message,
          details,
          requestId,
        },
      });
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      let status = HttpStatus.BAD_REQUEST;
      let code: string = ErrorCode.VALIDATION_ERROR;
      let message = 'خطأ في معالجة البيانات';

      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = ErrorCode.DUPLICATE_RESOURCE;
        message = 'يوجد سجل مطابق بالفعل (قيمة مكررة)';
      } else if (exception.code === 'P2003') {
        status = HttpStatus.CONFLICT;
        code = ErrorCode.RESOURCE_IN_USE;
        message = 'لا يمكن إتمام العملية لارتباط السجل ببيانات أخرى';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = ErrorCode.RESOURCE_NOT_FOUND;
        message = 'لم يتم العثور على السجل المطلوب';
      }

      response.status(status).json({
        error: {
          code,
          message,
          details: {},
          requestId,
        },
      });
      return;
    }

    this.logger.error(
      `Unhandled exception [${requestId}]`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: ErrorCode.INTERNAL_ERROR,
        message: 'حدث خطأ داخلي غير متوقع',
        details: {},
        requestId,
      },
    });
  }
}
