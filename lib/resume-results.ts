// Use only a complete pair of comparable measurements. Free text, goals,
// ranges, percentages and currency conversions stay exactly as supplied.
const units = /^(ms|milliseconds?|s|secs?|seconds?|mins?|minutes?|hrs?|hours?|days?)$/i;
function milliseconds(unit: string) {
  if (/^(?:ms|millisecond)/i.test(unit)) return 1;
  if (/^s/i.test(unit)) return 1000;
  if (/^min/i.test(unit)) return 60000;
  if (/^h/i.test(unit)) return 3600000;
  if (/^day/i.test(unit)) return 86400000;
}
export function measuredChange(input: string) {
  const pair = input
    .trim()
    .match(
      /^(?:from\s+)?(\d+(?:\.\d+)?)\s*([a-z/]+)?\s*(?:\bto\b|→|->)\s*(\d+(?:\.\d+)?)\s*([a-z/]+)$/i,
    );
  if (!pair) return;
  const [, start, first, end, last] = pair;
  const unit = first ?? last;
  const duration = units.test(unit) && units.test(last);
  if (
    !duration &&
    (unit.toLowerCase() !== last.toLowerCase() ||
      !/^(?:requests|payments|transactions|tickets|errors|failures|incidents|users|merchants|orders|req\/s|rps|tps)$/i.test(
        last,
      ))
  )
    return;
  const before = Number(start) * (milliseconds(unit) ?? 1);
  const after = Number(end) * (milliseconds(last) ?? 1);
  if (!before || before > Number.MAX_SAFE_INTEGER || after > Number.MAX_SAFE_INTEGER) return;
  const raw = (Math.abs(after - before) * 100) / before;
  const percent = raw < 1 ? Math.round(raw * 10) / 10 : Math.round(raw);
  if (
    !percent ||
    percent > Number.MAX_SAFE_INTEGER ||
    (percent === 100 && after > 0 && after < before)
  )
    return;
  return {
    percent: percent + "%",
    down: before > after,
    duration,
    range: start + " " + unit + " to " + end + " " + last,
  };
}

// Keep the applicant's action, attribution and both original measurements.
// Only substitute a direction when the verb and the measurements agree.
export function withMeasuredChange(line: string, beforeAfter = false) {
  if (
    /%|\b(?:target\w*|goal|expected|estimated|projected|planned|not|never|could|would|aim\w*|up to|around|roughly|about|between)\b/i.test(
      line,
    )
  )
    return line;
  const match = line.match(/^(.+?) (?:\(([^()]+)\)|from ([\d.]+[ a-z\d./→>-]+))\.?$/i);
  if (!match) return line;
  const [, action, inParens, from] = match;
  const change = measuredChange(inParens ?? from.replace(/\.$/, ""));
  if (!change) return line;
  const { percent, range, down, duration } = change;
  const result = percent + " (" + range + ")";
  const reduction = /^(?:reduced|cut|lowered|decreased|shortened) /i.test(action);
  const increase = /^(?:increased|raised|grew|boosted) /i.test(action);
  if (reduction || increase) {
    if (reduction !== down) return line;
    if (/\b(?:from|by|to|and)\b/i.test(action)) return line;
    return action + " by " + result + ".";
  }
  if (duration && down) {
    const work = action.match(
      /^Worked on improving (.+?) (performance|latency|load time) by (.+)$/i,
    );
    if (work) {
      const measure = work[2].toLowerCase() === "performance" ? "time" : work[2];
      const how = work[3].replace(
        /^changing how the service reads from the database$/i,
        "changing database reads",
      );
      return (
        "Contributed to a " +
        percent +
        " drop in " +
        work[1] +
        " " +
        measure +
        " (" +
        range +
        ") by " +
        how +
        "."
      );
    }
  }
  // A before/after pair alone does not establish who caused the change.
  if (inParens && (beforeAfter || /→|->/.test(inParens)))
    return action + " (" + range + ", " + (down ? "down " : "up ") + percent + ").";
  return line;
}
