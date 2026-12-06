import {
  type ArgumentsHost,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { DomainException, ErrorCode } from './domain.exception.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

function createMockHost(requestId?: string) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({
        method: 'GET',
        url: '/api/v1/test',
        requestId,
      }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('formats DomainException with its machine-readable code', () => {
    const { host, status, json } = createMockHost('req-123');

    filter.catch(
      new DomainException(
        ErrorCode.CONFLICT,
        'Duplicate entry',
        HttpStatus.CONFLICT,
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 409,
        code: 'CONFLICT',
        message: 'Duplicate entry',
        path: '/api/v1/test',
        requestId: 'req-123',
      }),
    );
  });

  it('formats standard Nest HttpException consistently', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new NotFoundException('Resource not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Resource not found',
      }),
    );
  });

  it('masks unexpected errors as 500 Internal server error', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new Error('sensitive database detail'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      }),
    );
  });
});
