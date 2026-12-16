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
    return <p className="cyber-label">Loading tags...</p>;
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
            <legend className="cyber-label mb-2 flex items-center gap-2">
              {label}
              {limit && (
                <span className="text-brand-green">
                  {selected.length}/{max}
                </span>
              )}
            </legend>

            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const active = value.includes(tag.key);

                return (
                  <button
                    key={tag.key}
                    type="button"
                    className="cyber-chip"
                    data-category={category}
                    data-tag={tag.key}
                    aria-pressed={active}
                    disabled={!active && full}
                    onClick={() => toggle(tag.key)}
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
