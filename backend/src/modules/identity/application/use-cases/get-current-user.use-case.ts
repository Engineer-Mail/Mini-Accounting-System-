import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository.js';

@Injectable()
export class GetCurrentUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(userId: string) {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'المستخدم غير موجود أو معطّل',
        401,
      );
    }
    return user.toPublicProfile();
  }
}
