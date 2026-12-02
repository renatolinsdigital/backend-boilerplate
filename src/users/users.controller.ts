import { Body, Controller, Delete, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../prisma/client';
import {
  ApiException,
  AuthRateLimit,
  CurrentUser,
  ErrorCode,
  JwtPayload,
  Public,
  UserNotFoundException,
  ZodApiBody,
  ZodValidationPipe,
} from '../common';
import { UsersService } from './users.service';
import {
  idSchema,
  paginationSchema,
  userRegistrationSchema,
  PaginationQuery,
  UserRegistrationDto,
} from './users.schemas';

const idParam = new ZodValidationPipe(idSchema);

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Public()
  @AuthRateLimit()
  @Post('register')
  @ApiOperation({ summary: 'Register a new user (always created with the GUEST role)' })
  @ZodApiBody(userRegistrationSchema)
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  create(@Body(new ZodValidationPipe(userRegistrationSchema)) body: UserRegistrationDto) {
    return this.usersService.create(body);
  }

  @Get()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get paginated list of users' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Items per page (1-1000, default: 10)',
  })
  @ApiResponse({ status: 200, description: 'Returns paginated users list' })
  @ApiResponse({ status: 401, description: 'Unauthorized - JWT token required' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid pagination parameters' })
  findByPage(@Query(new ZodValidationPipe(paginationSchema)) { page, limit }: PaginationQuery) {
    return this.usersService.findByPage(page, limit);
  }

  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1, description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Returns user details (without password)' })
  @ApiResponse({ status: 401, description: 'Unauthorized - JWT token required' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid ID format' })
  async findOne(@Param('id', idParam) id: number) {
    const user = await this.usersService.findOneById(id);

    if (!user) {
      throw new UserNotFoundException();
    }

    return user;
  }

  @Delete(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete a user (admins can delete anyone, others only themselves)' })
  @ApiParam({ name: 'id', type: Number, example: 1, description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User successfully deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized - JWT token required' })
  @ApiResponse({ status: 403, description: 'Forbidden - not an admin and not your own account' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid ID format' })
  async delete(@Param('id', idParam) id: number, @CurrentUser() currentUser: JwtPayload) {
    const isAdmin = currentUser.role === Role.ADMIN;

    if (!isAdmin && currentUser.sub !== id) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
        'Access denied to this resource',
      );
    }

    await this.usersService.delete(id);
    return { message: 'User deleted successfully' };
  }
}
