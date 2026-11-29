import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** The user AuthGuard loaded for this request. Type the parameter with the entity, e.g. `@CurrentUser() user: User`. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
