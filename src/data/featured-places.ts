import type { FeaturedPlace } from '../types/place'

import { destinations } from './destinations'

export const featuredPlaces: FeaturedPlace[] = destinations.map(place => ({...place,imageUrl:place.coverUrl}))