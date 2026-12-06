export interface ApiErrorResponseDto {
  success: false;
  statusCode: number;
  code: string;
  message: string | string[];
  path: string;
  timestamp: string;
  requestId?: string;
}

export interface PaginatedMetaDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponseDto<T> {
  success: true;
  data: T;
  meta?: PaginatedMetaDto;
}
