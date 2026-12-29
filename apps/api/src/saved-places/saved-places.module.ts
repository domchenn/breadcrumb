/** Saved places: single places a person keeps for later (Saved → Places in the app). */
import { Module } from '@nestjs/common'
import { SupabaseModule } from '../supabase/supabase.module.js'
import { SavedPlacesController } from './saved-places.controller.js'
import { SavedPlacesService } from './saved-places.service.js'

@Module({ imports: [SupabaseModule], controllers: [SavedPlacesController], providers: [SavedPlacesService] })
export class SavedPlacesModule {}
