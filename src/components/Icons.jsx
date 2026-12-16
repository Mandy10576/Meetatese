const base = {
  width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
};

const paths = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" /></>,
  heart: <><path d="M12 20.5s-7.5-4.4-7.5-10.1A4.4 4.4 0 0112 7.8a4.4 4.4 0 017.5 2.6c0 5.7-7.5 10.1-7.5 10.1z" /></>,
  bag: <><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8V6.5a3 3 0 016 0V8" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2H4.5l1.5-2z" /><path d="M10 20.5a2 2 0 004 0" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  chevron: <><path d="M6 9l6 6 6-6" /></>,
  check: <><path d="M5 12.5l4.5 4.5L19 7.5" /></>,
  trash: <><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></>,
  truck: <><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.7" /><circle cx="17" cy="17.5" r="1.7" /></>,
  swap: <><path d="M4 9h13l-3-3M20 15H7l3 3" /></>,
  cash: <><rect x="3" y="7" width="18" height="10" rx="1.5" /><circle cx="12" cy="12" r="2.4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  ruler: <><path d="M3 15L15 3l6 6L9 21z" /><path d="M7 11l2 2M10 8l2 2M13 5l2 2" /></>,
  filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
  // value props
  flax: <><path d="M12 21V8" /><path d="M12 14c-3 0-5-2-5-5 3 0 5 2 5 5zM12 14c3 0 5-2 5-5-3 0-5 2-5 5zM12 9c-2-1-3-3-3-5 2 1 3 3 3 5zM12 9c2-1 3-3 3-5-2 1-3 3-3 5z" /></>,
  wash: <><path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" /></>,
  wind: <><path d="M3 9h11a3 3 0 10-3-3M3 14h15a3 3 0 11-3 3M3 19h7" /></>,
  shell: <><circle cx="12" cy="12" r="8" /><circle cx="10" cy="10.5" r=".6" fill="currentColor" /><circle cx="14" cy="10.5" r=".6" fill="currentColor" /><circle cx="10" cy="14" r=".6" fill="currentColor" /><circle cx="14" cy="14" r=".6" fill="currentColor" /></>,
};

export function Icon({ name, size, ...rest }) {
  const props = { ...base, ...rest };
  if (size) { props.width = size; props.height = size; }
  return <svg {...props}>{paths[name]}</svg>;
}

export function Star({ filled = true }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2">
      <path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7z" />
    </svg>
  );
}

export function Stars({ rating }) {
  return (
    <span className="stars" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} filled={i <= Math.round(rating)} />)}
    </span>
  );
}

export function PayIcon({ type }) {
  const label = { upi: 'UPI', visa: 'VISA', mc: 'Mastercard', rupay: 'RuPay' }[type];
  return (
    <span className={`pay pay-${type}`} role="img" aria-label={label}>
      {type === 'mc' ? (
        <svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true">
          <circle cx="13" cy="11" r="7" fill="#c9443a" /><circle cx="21" cy="11" r="7" fill="#d9993a" fillOpacity=".85" />
        </svg>
      ) : label}
    </span>
  );
}
