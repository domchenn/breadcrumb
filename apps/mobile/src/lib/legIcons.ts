/**
 * The icon for each way of getting to a stop (walk, bike, bus, T, ferry, drive).
 * Used by Make's stop list.
 */
import { Bike, Bus, Car, Footprints, Ship, TrainFront, type LucideIcon } from 'lucide-react-native'
import type { TravelMode } from '@breadcrumb/contracts'

export const LEG_ICONS: Record<TravelMode, LucideIcon> = { walk: Footprints, bike: Bike, drive: Car, bus: Bus, train: TrainFront, ferry: Ship }
