import { NotFoundException } from '@nestjs/common';

export class UserNotFoundException extends NotFoundException {
  constructor() {
    // Generic message to prevent information disclosure about which users exist
    super('Resource not found');
    this.name = 'UserNotFoundException';
  }
}
