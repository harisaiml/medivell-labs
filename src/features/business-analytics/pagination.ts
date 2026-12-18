export const BUSINESS_ANALYTICS_PAGE_SIZE = 1000;

export async function visitAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  visit: (rows: T[]) => void,
) {
  let count = 0;
  for (let from = 0; ; from += BUSINESS_ANALYTICS_PAGE_SIZE) {
    let page: { data: T[] | null; error: unknown };
    try {
      page = await loadPage(from, from + BUSINESS_ANALYTICS_PAGE_SIZE - 1);
    } catch {
      return null;
    }
    const { data, error } = page;
    if (error || !data) return null;
    count += data.length;
    visit(data);
    if (data.length < BUSINESS_ANALYTICS_PAGE_SIZE) return count;
  }
}
