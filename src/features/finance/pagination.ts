const pageSize = 500;

type Page<T> = {
  data: T[] | null;
  count: number | null;
  error: { message: string } | null;
};

export async function readAllPages<T>(fetchPage: (from: number, to: number) => PromiseLike<Page<T>>) {
  const records: T[] = [];
  let from = 0;

  while (true) {
    const page = await fetchPage(from, from + pageSize - 1);
    if (page.error) return { data: [] as T[], error: page.error };
    if (page.count === null) return { data: [] as T[], error: { message: "The result count could not be verified." } };

    const rows = page.data ?? [];
    records.push(...rows);
    if (records.length >= page.count) return { data: records, error: null };
    if (!rows.length) return { data: [] as T[], error: { message: "Pagination ended before all records were loaded." } };
    from += rows.length;
  }
}
