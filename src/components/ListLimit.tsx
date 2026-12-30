import { LIST_LIMIT } from "@/lib/server/limits";

/** Said under a list that stopped at its limit, so nobody takes it for the whole. */
export default function ListLimit({ count }: { count: number }) {
  if (count < LIST_LIMIT) return null;
  return (
    <p className="muted" role="note">
      Showing the newest {LIST_LIMIT}. Use the filter or the search to find others.
    </p>
  );
}
