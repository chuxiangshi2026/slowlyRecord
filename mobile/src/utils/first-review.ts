const FIRST_REVIEW_KEY = 'slowlyrecord-first-review-complete'

export function markFirstReviewComplete(): boolean {
  try {
    if (uni.getStorageSync(FIRST_REVIEW_KEY) === '1') return false
    uni.setStorageSync(FIRST_REVIEW_KEY, '1')
    return true
  } catch {
    return false
  }
}
