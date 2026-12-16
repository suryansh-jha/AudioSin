const CATEGORY_STYLE = {
  SOUND_SOURCE: "border-brand-green/40 text-brand-green",
  FUNCTIONAL_ROLE: "border-brand-cyan/40 text-brand-cyan",
  GENRE_STYLE: "border-purple-400/40 text-purple-300",
  MOOD: "border-amber-400/40 text-amber-300"
};

// Read-only display of an asset's contextual tags.
function TagList({ tags, emptyText = "" }) {
  if (!tags || tags.length === 0) {
    return emptyText ? (
      <p className="font-mono text-[10px] text-on-surface-variant">{emptyText}</p>
    ) : null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
      {tags.map((tag) => (
        <li
          key={tag.key}
          data-tag={tag.key}
          className={`px-2 py-0.5 rounded-full border bg-brand-dark font-mono text-[10px] ${
            CATEGORY_STYLE[tag.category] || "border-outline-variant text-on-surface"
          }`}
        >
          {tag.label}
        </li>
      ))}
    </ul>
  );
}

export default TagList;
