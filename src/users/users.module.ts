import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { PasswordService } from './password.service';
import { UsersController } from './users.controller';

// PrismaModule is global, so PrismaService is available without importing it here
@Module({
  controllers: [UsersController],
  providers: [UsersService, PasswordService],
  exports: [UsersService],
})
export class UsersModule {}
