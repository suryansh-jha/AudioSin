import { useVocabulary } from "../utils/useVocabulary";

// Chip selector for the controlled contextual vocabulary.
//  value / onChange : array of tag keys such as "MOOD:dark"
//  limit            : true  -> at most maxPerCategory per category (upload/edit)
//                     false -> any number (search filters)
function TagSelector({ value, onChange, limit = true, idPrefix = "tags" }) {
  const { vocabulary, error } = useVocabulary();

  if (error) {
    return <p className="font-mono text-xs text-red-400">{error}</p>;
  }

  if (!vocabulary) {
    return (
      <p className="font-mono text-xs text-on-surface-variant">
        Loading tags...
      </p>
    );
  }

  const max = limit ? vocabulary.maxPerCategory : Infinity;

  function toggle(key) {
    onChange(
      value.includes(key)
        ? value.filter((item) => item !== key)
        : [...value, key]
    );
  }

  return (
    <div className="space-y-4">
      {vocabulary.categories.map(({ category, label, tags }) => {
        const selected = value.filter((key) => key.startsWith(`${category}:`));
        const full = selected.length >= max;

        return (
          <fieldset key={category} id={`${idPrefix}-${category}`}>
            <legend className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              {label}
              {limit && (
                <span className="ml-2 text-brand-cyan">
                  {selected.length}/{max}
                </span>
              )}
            </legend>

            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => {
                const active = value.includes(tag.key);
                const disabled = !active && full;

                return (
                  <button
                    key={tag.key}
                    type="button"
                    data-tag={tag.key}
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => toggle(tag.key)}
                    className={`px-3 py-1.5 rounded-full border font-mono text-[11px] transition-colors ${
                      active
                        ? "bg-brand-green text-brand-dark border-brand-green"
                        : "bg-brand-dark text-on-surface border-outline-variant hover:border-brand-green/60"
                    } disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-outline-variant`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

export default TagSelector;
