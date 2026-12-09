import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Like JwtAuthGuard but never rejects — sets req.user when a valid token is
 * present and leaves it undefined for guests. Used on endpoints that serve
 * different content per tier (e.g. stream sources).
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handleRequest(_err: any, user: any) {
    return user ?? null;
  }
}
