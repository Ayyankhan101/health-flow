import Link from "next/link";

/** One value from the address, or undefined when it is missing or not on the list. */
export function oneOf<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
): T | undefined {
  return allowed.find((entry) => entry === value);
}

/**
 * The filter row above an administrator's list: a plain form, so it works as a link.
 * With `submit` it is posted instead, for a search that must stay out of the address.
 */
export default function AdminFilters({
  action,
  submit,
  search,
  choice,
  day,
}: {
  action: string;
  submit?: (form: FormData) => Promise<void>;
  search?: { label: string; value: string };
  choice: { name: string; all: string; options: readonly string[]; value?: string };
  day?: { value?: string };
}) {
  return (
    <form className="row filters tools" action={submit ?? action}>
      {search && (
        <input
          type="search"
          name="q"
          defaultValue={search.value}
          placeholder={search.label}
          aria-label={search.label}
        />
      )}
      {day && <input type="date" name="day" defaultValue={day.value} aria-label="Day" />}
      <select
        name={choice.name}
        defaultValue={choice.value ?? ""}
        aria-label={choice.all}
      >
        <option value="">{choice.all}</option>
        {choice.options.map((option) => (
          <option key={option} value={option}>
            {option[0]!.toUpperCase() + option.slice(1)}
          </option>
        ))}
      </select>
      <button type="submit" className="btn">
        Filter
      </button>
      <Link className="more" href={action}>
        Clear
      </Link>
    </form>
  );
}
