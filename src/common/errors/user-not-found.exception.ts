import { HttpStatus } from '@nestjs/common';
import { ApiException } from './api.exception';
import { ErrorCode } from './error-codes';

export class UserNotFoundException extends ApiException {
  constructor() {
    // Generic message to prevent information disclosure about which users exist
    super(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Resource not found');
    this.name = 'UserNotFoundException';
  }
}
