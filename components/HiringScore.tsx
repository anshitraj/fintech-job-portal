export function HiringScore({ value }: { value: number | null }) {
  if (value === null) return <small className="noScore">Unrated</small>;
  return (
    <span
      className="hiringDial"
      role="img"
      aria-label={"Hiring score " + value.toFixed(1) + " out of 10"}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="19" stroke="#e8edf6" />
        <circle
          cx="22"
          cy="22"
          r="19"
          stroke="currentColor"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={value * 10 + " 100"}
        />
      </svg>
      <b>{value.toFixed(1)}</b>
    </span>
  );
}
