export function localLight(hour: number) {
  return hour < 6 || hour >= 19 ? 'night' : hour >= 16 ? 'golden' : 'day';
}
export type Light = ReturnType<typeof localLight>;

// A translucent lighting pass keeps the painting and all interaction coordinates intact.
export function LibraryLight({ light }: { light: Light }) {
  if (light === 'day') return null;
  return (
    <div aria-hidden="true" className={'light-pass ' + light}>
      {light === 'night' && (
        <svg className="desk-candle" width="48" height="80" viewBox="0 0 48 80">
          <ellipse cx="24" cy="75" rx="12" ry="2.3" fill="#54290f" />
          <ellipse cx="24" cy="74" rx="11" ry="1.5" fill="#e0a95e" />
          <path
            d="M17 73Q23 71 22 58L16 54H32L26 58Q25 71 31 73Z"
            fill="#8d551e"
            stroke="#ffdb8b"
            strokeWidth=".8"
          />
          <rect x="20.5" y="26" width="7" height="28" rx="1" fill="#ffdfaa" />
          <path d="M26 27V54" stroke="#d69054" strokeWidth="2" />
          <path d="M24 27V22" stroke="#774225" />
          <path
            className="flame"
            d="M24 24 Q17 21 24 9 Q31 22 24 24"
            fill="#fff7d9"
            stroke="#ffb140"
            strokeWidth="1"
          />
        </svg>
      )}
    </div>
  );
}
