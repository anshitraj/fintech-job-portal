export function Globe() {
  return (
    <svg viewBox="0 0 180 126" fill="none" aria-hidden="true">
      <defs>
        <pattern id="land" width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".94" fill="currentColor" />
        </pattern>
        <clipPath id="sphere">
          <circle cx="90" cy="63" r="52" />
        </clipPath>
        <radialGradient id="sea" cx=".25" cy=".25" r=".8">
          <stop stopColor="currentColor" stopOpacity=".15" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke="currentColor" strokeWidth=".8">
        <path opacity=".36" strokeDasharray="2 3" d="M13 98a84 20 -24 0 1 154-70" />
        <g transform="rotate(15 90 63)">
          <circle cx="90" cy="63" r="52" fill="url(#sea)" />
          <g opacity=".45" strokeWidth=".6">
            <ellipse cx="90" cy="63" rx="20" ry="52" />
            <ellipse cx="90" cy="63" rx="38" ry="52" />
            <ellipse cx="90" cy="63" rx="48" ry="52" />
            <path d="M90 11v104M38 63h104M41 46q49-10 98 0M49 31q41-13 82 0M41 80q49 10 98 0M49 95q41 13 82 0M62 19q28-8 56 0M62 107q28 8 56 0" />
          </g>
          <g clipPath="url(#sphere)" stroke="none" fill="url(#land)">
            <path d="m35 58 4-27 24-15 11 9-8 5 3 5-9 3-3 10-7 2-4 10 4 4 6-1 7 4 8 7-3 8-6 4-2 11 3 7-7-5-5-17-6-8 1-7-6-6zM78 42l7-5 6 1 6-5-2-8 9-7 29 7 13 33-8 6-3 10-8-6-2-8-7 1-4 9-8-11-5-3-3 4-7-2-5-6-11 1-3-5 6-2z" />
            <path d="m80 53 9 1 5 6 9 5-7 10 1 6-8 15-5-1-2-17-6-4-8-1-1-10 6-8zm18 35 4-7-1 9-3 2zm-17-54 1-5 8-10 4 8-4 6-4-2-2 6zM69 43l4-9 3 8zM124 82l13-8 8 8-13 12-7-3z" />
          </g>
        </g>
        <path d="M13 98a84 20 -24 0 0 154-70" />
        <path d="M13 98Q9 90 33 69M167 28q-3-7-27 0" opacity=".8" />
        <g fill="currentColor">
          <circle cx="35" cy="102" r="2.8" />
          <circle cx="150" cy="52" r="2.8" />
          <circle cx="73" cy="40" r="2.2" />
          <circle cx="73" cy="40" r="5" fill="none" opacity=".65" />
        </g>
        <path d="M27 30v8m-4-4h8m115 55v10m-5-5h10" />
      </g>
    </svg>
  );
}
