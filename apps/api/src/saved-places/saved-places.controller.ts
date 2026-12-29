/**
 * The caller's saved places (sign-in required, private to them): GET and POST
 * /v1/me/saved-places and DELETE /v1/me/saved-places/:placeId. Saving a place that's
 * already saved returns it; removing one that's gone is fine.
 */
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger'
import { SavedPlace, SavedPlaceList, SavedPlaceParams, SavedPlaceRemoved, SavePlaceBody } from '@breadcrumb/contracts'
import { z } from 'zod'
import type { AuthUser } from '../auth/auth-user.js'
import { CurrentUser } from '../auth/decorators.js'
import { openApiSchema } from '../common/openapi-schema.js'
import { ZodValidationPipe } from '../common/zod-validation.pipe.js'
import { SavedPlacesService } from './saved-places.service.js'

type PlaceParams = z.infer<typeof SavedPlaceParams>
type PlaceBody = z.infer<typeof SavePlaceBody>
type Place = z.infer<typeof SavedPlace>
type Places = z.infer<typeof SavedPlaceList>
type Removed = z.infer<typeof SavedPlaceRemoved>

@ApiTags('me')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sign in required' })
@Controller('v1/me/saved-places')
export class SavedPlacesController {
  constructor(private readonly savedPlaces: SavedPlacesService) {}

  @Get()
  @ApiOkResponse({ schema: openApiSchema(SavedPlaceList) })
  async list(@CurrentUser() user: AuthUser): Promise<Places> {
    return { places: await this.savedPlaces.list(user) }
  }

  @Post()
  @HttpCode(200)
  @ApiBody({ schema: openApiSchema(SavePlaceBody) })
  @ApiOkResponse({ schema: openApiSchema(SavedPlace) })
  async save(@Body(new ZodValidationPipe(SavePlaceBody)) body: PlaceBody, @CurrentUser() user: AuthUser): Promise<Place> {
    return this.savedPlaces.save(body, user)
  }

  @Delete(':placeId')
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchema(SavedPlaceRemoved) })
  async remove(@Param(new ZodValidationPipe(SavedPlaceParams)) params: PlaceParams, @CurrentUser() user: AuthUser): Promise<Removed> {
    await this.savedPlaces.remove(params.placeId, user)
    return { removed: true }
  }
}
