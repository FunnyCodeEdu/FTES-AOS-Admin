/** Report-only sessions may enter these read surfaces, regardless of accidental extra grants. */
export function isMarketReviewerPath(path: string): boolean {
  return ["/", "/analytics/market", "/academic/student-emails"].includes(path);
}
