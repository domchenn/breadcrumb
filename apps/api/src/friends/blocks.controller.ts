/**
 * Blocking (M21a), all about the caller and sign-in required: GET /v1/me/blocks (the
 * people you blocked) and PUT / DELETE /v1/me/blocks/:userId. A block hides each person
 * from the other everywhere (enforced by the database).
 */
import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger'
import { BlockedPeople, BlockState, PersonParams } from '@breadcrumb/contracts'
import { z } from 'zod'
import type { AuthUser } from '../auth/auth-user.js'
import { CurrentUser } from '../auth/decorators.js'
import { openApiSchema } from '../common/openapi-schema.js'
import { ZodValidationPipe } from '../common/zod-validation.pipe.js'
import { BlocksService } from './blocks.service.js'

type OtherParams = z.infer<typeof PersonParams>
type Blocked = z.infer<typeof BlockState>
type People = z.infer<typeof BlockedPeople>

const personPipe = new ZodValidationPipe(PersonParams)

@ApiTags('friends')
@ApiBearerAuth()
@Controller('v1/me/blocks')
export class BlocksController {
  constructor(private readonly blocks: BlocksService) {}

  @Get()
  @ApiUnauthorizedResponse({ description: 'Sign in required' })
  @ApiOkResponse({ schema: openApiSchema(BlockedPeople) })
  async list(@CurrentUser() user: AuthUser): Promise<People> {
    return { people: await this.blocks.blockedPeople(user) }
  }

  @Put(':userId')
  @HttpCode(200)
  @ApiUnauthorizedResponse({ description: 'Sign in required' })
  @ApiUnprocessableEntityResponse({ description: 'Blocking yourself' })
  @ApiNotFoundResponse({ description: 'No such person' })
  @ApiOkResponse({ schema: openApiSchema(BlockState) })
  async block(@Param(personPipe) params: OtherParams, @CurrentUser() user: AuthUser): Promise<Blocked> {
    return { blocked: await this.blocks.setBlocked(params.userId, true, user) }
  }

  @Delete(':userId')
  @HttpCode(200)
  @ApiUnauthorizedResponse({ description: 'Sign in required' })
  @ApiOkResponse({ schema: openApiSchema(BlockState) })
  async unblock(@Param(personPipe) params: OtherParams, @CurrentUser() user: AuthUser): Promise<Blocked> {
    return { blocked: await this.blocks.setBlocked(params.userId, false, user) }
  }
}
