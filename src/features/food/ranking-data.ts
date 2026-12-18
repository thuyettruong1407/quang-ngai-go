import { useMemo } from 'react'
import { usePartners, type Partner } from '../../lib/catalog'
import { useRows } from '../../lib/cloud'
import { db } from '../../lib/firebase'

export const rankingTabs = [
  ['popular', 'Được yêu thích'], ['rated', 'Đánh giá cao'], ['value', 'Ngon - bổ - rẻ'],
  ['weekly', 'Nổi bật tuần này'], ['new', 'Mới khám phá'],
] as const
export type RankingTab = typeof rankingTabs[number][0]

type ReviewRow = {
  id: string
  uid: string
  point: string
  stars: number
  checkedIn?: boolean
  updatedAt?: { toMillis(): number }
}

export type RankingEntry = {
  id: string
  restaurant: Partner
  rank: number | null
  rating: number | null
  reviewCount: number
  score: number
  recentCount: number
}

const WEEK = 7 * 24 * 60 * 60 * 1000
const PRIOR = 3.5
const PRIOR_WEIGHT = 5

// Only count reviews with the deterministic document ID required by Firestore rules.
// Check-ins provide a modest signal; likes, Google ratings and sponsorship never affect rank.
export function rankEateries(eateries: Partner[], reviews: ReviewRow[], category: RankingTab, now = Date.now()): RankingEntry[] {
  const byPoint = new Map<string, Map<string, ReviewRow>>()
  for (const review of reviews) {
    if (!review.point || !review.uid || review.id !== `${review.point}_${review.uid}` ||
      !Number.isInteger(review.stars) || review.stars < 1 || review.stars > 5) continue
    const pointReviews = byPoint.get(review.point) ?? new Map<string, ReviewRow>()
    pointReviews.set(review.uid, review)
    byPoint.set(review.point, pointReviews)
  }
  const entries = eateries.filter(item => item.id && item.name && item.kind !== 'dac-san-dia-phuong').map(restaurant => {
    const list = [...(byPoint.get(restaurant.id)?.values() ?? [])]
    const reviewCount = list.length
    const rating = reviewCount ? list.reduce((sum, review) => sum + review.stars, 0) / reviewCount : null
    const recent = list.filter(review => {
      const time = review.updatedAt?.toMillis?.()
      return typeof time === 'number' && time <= now && time >= now - WEEK
    })
    const recentCount = recent.length
    const checked = list.filter(review => review.checkedIn).length
    const bayesian = rating === null ? 0 : (rating * reviewCount + PRIOR * PRIOR_WEIGHT) / (reviewCount + PRIOR_WEIGHT)
    const score = category === 'weekly'
      ? recentCount ? (recent.reduce((sum, review) => sum + review.stars, 0) + PRIOR * PRIOR_WEIGHT) / (recentCount + PRIOR_WEIGHT) + Math.log1p(recentCount) * .12 : 0
      : category === 'rated' ? bayesian
        : category === 'value' ? bayesian + (restaurant.priceTier === 1 ? .3 : restaurant.priceTier === 2 ? .1 : 0)
          : category === 'new' ? bayesian + (recentCount ? .15 : 0)
            : bayesian + Math.log1p(reviewCount) * .12 + Math.min(checked, 5) * .02
    return { id: restaurant.id, restaurant, rank: null, rating, reviewCount, score, recentCount }
  })
  const sorted = entries.sort((a, b) => b.score - a.score || b.reviewCount - a.reviewCount || a.restaurant.name.localeCompare(b.restaurant.name, 'vi'))
  let position = 0
  return sorted.map(entry => ({ ...entry, rank: entry.reviewCount && (category !== 'weekly' || entry.recentCount) ? ++position : null }))
}

export function useRanking(category: RankingTab) {
  const eateries = usePartners()
  const reviews = useRows<ReviewRow>('reviews')
  const rows = useMemo(() => rankEateries(eateries.rows, reviews.rows, category), [eateries.rows, reviews.rows, category])
  return {
    rows,
    loading: eateries.loading || reviews.loading,
    error: !db ? 'Chưa cấu hình Firebase. Bảng xếp hạng cần dữ liệu quán và đánh giá từ Firestore.'
      : eateries.error || reviews.error ? 'Không tải được dữ liệu quán hoặc đánh giá. Vui lòng kiểm tra kết nối và thử lại.' : '',
  }
}