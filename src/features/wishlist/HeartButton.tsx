import { useWishlist } from './WishlistContext';

export default function HeartButton({ productId, name, className = '' }: { productId: string | number; name: string; className?: string }) {
  const { has, toggle } = useWishlist();
  const on = has(productId);
  return (
    <button
      type="button" className={`heart ${on ? 'on' : ''} ${className}`} aria-pressed={on}
      aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(productId); }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M12 20.5s-7.5-4.4-7.5-10.1A4.4 4.4 0 0112 7.8a4.4 4.4 0 017.5 2.6c0 5.7-7.5 10.1-7.5 10.1z" />
      </svg>
    </button>
  );
}
