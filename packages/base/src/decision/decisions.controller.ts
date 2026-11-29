import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from '@whitebank/core';
import { User } from '../auth/user.entity';
import { DecisionService } from './decision.service';

@Controller('decisions')
export class DecisionsController {
  constructor(private readonly decisions: DecisionService) {}

  /** Proves reproducibility: recomputes the decision from stored inputs + rule set version. */
  @Get(':id/replay')
  replay(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.decisions.replay(id, user);
  }
}
