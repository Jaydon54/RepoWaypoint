// Calculate file size in reasonable units, not always default to kb
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "Unknown";
  }

  if (bytes === 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB", "PB"];

  const index = Math.min(
    Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
    units.length - 1,
  );

  const size = bytes / Math.pow(1024, index);

  return `${size.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })} ${units[index]}`;
}

// if the precentage of a language is less than 0.1%, display it as "<0.1%" rather than 0.0%
export function formatPercentage(value: number): string {
  if (value > 0 && value < 0.1) {
    return "<0.1%";
  }

  return `${value.toFixed(1)}%`;
}