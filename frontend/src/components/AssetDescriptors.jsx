// Tempo and musical-key chips for one asset (Batch 3).
// Only AVAILABLE values are shown as facts; uncertain estimates are
// marked with "~" and "?", and missing values are labelled honestly.

const TEMPO_TEXT = {
  NOT_APPLICABLE: "No tempo",
  FAILED: "Tempo error",
  PENDING: "Tempo pending",
  PROCESSING: "Tempo pending"
};

const KEY_TEXT = {
  NOT_APPLICABLE: "No key",
  FAILED: "Key error",
  PENDING: "Key pending",
  PROCESSING: "Key pending"
};

const TITLES = {
  AVAILABLE: "Reliable estimate (used for filters and ranking)",
  UNRELIABLE: "Low-confidence estimate (not used for filters or ranking)",
  NOT_APPLICABLE: "Not meaningful for this recording (too short, silent or no clear rhythm/pitch)",
  FAILED: "Analysis failed for this recording",
  PENDING: "Not analysed yet",
  PROCESSING: "Not analysed yet"
};

function tempoText({ status, bpm }) {
  if (status === "AVAILABLE") return `${bpm.toFixed(1)} BPM`;
  if (status === "UNRELIABLE" && bpm) return `~${Math.round(bpm)} BPM ?`;
  return TEMPO_TEXT[status] || "No tempo";
}

function keyText({ status, label }) {
  if (status === "AVAILABLE") return label;
  if (status === "UNRELIABLE" && label) return `~${label} ?`;
  return KEY_TEXT[status] || "No key";
}

function AssetDescriptors({ descriptor, compact = false }) {
  const size = compact ? "cyber-chip cyber-chip--sm" : "cyber-chip";

  if (!descriptor) {
    return (
      <div className="flex flex-wrap gap-1.5" data-testid="descriptors">
        <span className={size} data-status="NONE" title="Run npm run analysis:backfill">
          Not analysed
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5" data-testid="descriptors">
      <span
        className={size}
        data-kind="tempo"
        data-status={descriptor.tempo.status}
        title={TITLES[descriptor.tempo.status]}
      >
        {tempoText(descriptor.tempo)}
      </span>
      <span
        className={size}
        data-kind="key"
        data-status={descriptor.key.status}
        title={TITLES[descriptor.key.status]}
      >
        {keyText(descriptor.key)}
      </span>
    </div>
  );
}

export default AssetDescriptors;
