// Read-only display of an asset's contextual tags.
function TagList({ tags, emptyText = "" }) {
  if (!tags || tags.length === 0) {
    return emptyText ? <p className="cyber-label">{emptyText}</p> : null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
      {tags.map((tag) => (
        <li
          key={tag.key}
          className="cyber-chip cyber-chip--sm"
          data-category={tag.category}
          data-tag={tag.key}
          title={tag.category.replace("_", " ").toLowerCase()}
        >
          {tag.label}
        </li>
      ))}
    </ul>
  );
}

export default TagList;
