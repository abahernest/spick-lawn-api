import { UserRole } from '../../users/entities/user.entity';

export class JWTPayload {
  sub: string;
  email: string;
  role: UserRole;
}
