export const FINANCE_PAGE_SIZE = 1000;

export async function visitAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  visit: (records: T[]) => void,
) {
  let count = 0;
  for (let from = 0; ; from += FINANCE_PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + FINANCE_PAGE_SIZE - 1);
    if (error || !data) return null;
    count += data.length;
    visit(data);
    if (data.length < FINANCE_PAGE_SIZE) return count;
  }
}

export async function loadAllPages<T>(loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const records: T[] = [];
  const count = await visitAllPages(loadPage, (page) => records.push(...page));
  return count === null ? null : records;
}
