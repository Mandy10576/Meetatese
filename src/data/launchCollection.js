// The 11 launch shirts: one product per colour.
// One source for the shop's preview catalogue, the database seed, the pre-rendered
// product pages and the sitemap. Plain JS with no imports, so vite.config.js can read it too.

export const BRAND = 'MEET AT EASE';
export const MATERIAL = '100% Pure European Flax Linen';
export const LAUNCH_CATEGORY = { slug: 'pure-linen-shirts', name: 'Pure Linen Shirts' };
export const LAUNCH_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
/** Placeholder until the final price is set in the admin. */
export const LAUNCH_PRICE = 3499;

export const LAUNCH_ATTRIBUTES = {
  fabric: '100% pure European flax linen',
  buttons: 'Natural shell buttons, plastic-free',
  finish: 'Pre-shrunk, bio-enzyme washed',
};

// `shade` is the main search synonym: it goes in the <title> tag and in the image alt text.
// `hex` was sampled from the fabric swatch photos.
const RAW = [
  {
    color: 'Olive Green', hex: '#5C5039', shade: 'olive brown', sku: 'OLIVEG',
    description: 'Grounded, earthy, and effortlessly versatile, our Olive Green Pure Linen Shirt brings a warm, khaki-brown undertone that feels right at home from sunlit mornings to quiet evening gatherings. Woven from 100% pure European flax, this breathable olive shirt softens with every wash—offering an easygoing, relaxed drape without ever feeling heavy.',
    stylePairing: 'Pairs effortlessly with off-white linen trousers, beige chinos, or washed blue denim.',
    keywords: ['olive green linen shirt', 'olive brown linen shirt', 'warm khaki linen shirt', 'earthy green pure linen shirt'],
    metaShade: 'an earthy olive brown',
  },
  {
    color: 'Terracotta Rust', hex: '#A8423A', shade: 'brick red', sku: 'TERRAC',
    description: 'Rich, sunbaked, and full of character, our Terracotta Rust Pure Linen Shirt captures the warmth of natural earth and late-afternoon light. Crafted from 100% pure European flax, this burnt brick-red linen shirt makes an understated statement while keeping you cool, airy, and comfortable all day long.',
    stylePairing: 'Looks sharp alongside cream trousers, raw denim, or warm sand shorts.',
    keywords: ['rust linen shirt', 'terracotta linen shirt', 'burnt orange linen shirt', 'brick red pure linen shirt'],
    metaShade: 'a sunbaked burnt orange',
  },
  {
    color: 'Mist Blue', hex: '#A3AFC0', shade: 'powder blue', sku: 'MISTBL',
    description: 'Calm, breezy, and effortlessly refreshing, our Mist Blue Pure Linen Shirt blends soft powder blue and cool ice-blue undertones into an everyday staple. Made from 100% pure European flax, it delivers a crisp yet relaxed feel that carries you seamlessly from workday focus to coastal weekend ease.',
    stylePairing: 'Easy to style with tailored navy trousers, crisp white chinos, or light grey linen pants.',
    keywords: ['powder blue linen shirt', 'ice blue linen shirt', 'light blue pure linen shirt', 'sky blue linen shirt'],
    metaShade: 'a soft powder blue',
  },
  {
    color: 'Midnight Black', hex: '#15181C', shade: 'jet black', sku: 'MIDNIG',
    description: 'Sharp, timeless, and unexpectedly breathable, our Midnight Black Pure Linen Shirt reimagines classic jet-black shirting for warm weather. Spun from 100% pure European flax, the natural weave gives the deep black shade a subtle organic texture—giving you a clean, elevated look that stays cool even under the sun.',
    stylePairing: 'Wear it buttoned up with charcoal trousers for evening dinners, or layered open over a white tee with relaxed-fit jeans.',
    keywords: ['black pure linen shirt', 'jet black linen shirt', 'charcoal black linen shirt', 'mens black linen shirt'],
    metaShade: 'a deep jet black',
  },
  {
    color: 'Cloud White', hex: '#F1EEE8', shade: 'off white', sku: 'CLOUDW',
    description: 'Clean, weightless, and endlessly adaptable, our Cloud White Pure Linen Shirt carries the soft, natural purity of unbleached off-white and ivory flax. Crafted from 100% pure European linen, it offers a breathable, skin-friendly drape that feels like a second skin—an essential companion for effortless dressing year-round.',
    stylePairing: 'Pairs with literally everything—from olive chinos and dark denim to tailored beige trousers.',
    keywords: ['white pure linen shirt', 'off white linen shirt', 'ivory linen shirt', 'natural white linen shirt'],
    metaShade: 'a natural off-white ivory',
  },
  {
    color: 'Blush Pink', hex: '#E3D3CF', shade: 'light pink', sku: 'BLUSHP',
    description: 'Subtle, refined, and quietly confident, our Blush Pink Pure Linen Shirt introduces a soft pastel rose undertone that flatters every skin tone. Woven from 100% pure European flax, this light pink linen shirt brings a gentle, relaxed warmth to daytime outings, brunches, and warm-weather celebrations.',
    stylePairing: 'Complements stone-grey trousers, crisp white linen pants, or classic indigo jeans.',
    keywords: ['light pink linen shirt', 'pastel pink linen shirt', 'blush pink pure linen shirt', 'rose pink linen shirt'],
    metaShade: 'a soft pastel light pink',
  },
  {
    color: 'Misty Pista', hex: '#97A897', shade: 'sage green', sku: 'MISTYP',
    description: 'Soothing, fresh, and rooted in nature, our Misty Pista Pure Linen Shirt strikes the ideal balance between muted sage green and soft pastel pista. Crafted from 100% pure European flax, its airy weave and calm green hue bring a cool, unhurried energy to warm summer afternoons.',
    stylePairing: 'Pairs beautifully with ecru trousers, light beige chinos, or relaxed white denim.',
    keywords: ['sage green linen shirt', 'pista green linen shirt', 'pastel green linen shirt', 'mint green pure linen shirt'],
    metaShade: 'a muted sage and pista green',
  },
  {
    color: 'Warm Taupe', hex: '#94867E', shade: 'mushroom grey', sku: 'WARMTA',
    description: 'Understated, modern, and deeply versatile, our Warm Taupe Pure Linen Shirt blends earthy mushroom-grey and warm stone-brown tones for a quiet-luxury aesthetic. Made from 100% pure European flax, it offers a rich natural texture that transitions effortlessly from smart-casual meetings to relaxed travel days.',
    stylePairing: 'Looks refined with dark brown trousers, black denim, or off-white linen pants.',
    keywords: ['taupe linen shirt', 'mushroom grey linen shirt', 'grey brown linen shirt', 'stone grey pure linen shirt'],
    metaShade: 'an earthy mushroom grey taupe',
  },
  {
    color: 'Ocean Navy', hex: '#18223A', shade: 'navy blue', sku: 'OCEANN',
    description: 'Deep, composed, and reliably classic, our Ocean Navy Pure Linen Shirt offers a rich dark-blue hue softened by the natural slub texture of 100% pure European flax. Designed for breathable comfort from desk to dinner, this navy blue linen shirt holds its presence without feeling stiff or formal.',
    stylePairing: 'Pair with beige chinos, white trousers, or grey tailored pants for a clean, timeless silhouette.',
    keywords: ['navy blue pure linen shirt', 'dark blue linen shirt', 'midnight navy linen shirt', 'indigo blue linen shirt'],
    metaShade: 'a rich classic navy blue',
  },
  {
    color: 'Dusty Mauve', hex: '#A28EA4', shade: 'onion pink', sku: 'DUSTYM',
    description: 'Distinctive, artistic, and softly muted, our Dusty Mauve Pure Linen Shirt weaves together subtle onion-pink and dusty lavender-grey undertones. Crafted from 100% pure European flax, this unique earthy pastel stands apart from ordinary shirting while maintaining an easy, laid-back feel.',
    stylePairing: 'Pairs naturally with charcoal grey trousers, off-white linen pants, or faded blue denim.',
    keywords: ['mauve linen shirt', 'onion pink linen shirt', 'dusty pink linen shirt', 'lavender grey pure linen shirt'],
    metaShade: 'a soft onion pink mauve',
  },
  {
    color: 'Pale Yellow', hex: '#EBDDB6', shade: 'ecru beige', sku: 'PALEYE',
    description: 'Warm, sun-washed, and quietly uplifting, our Pale Yellow Pure Linen Shirt sits between soft butter-cream and natural ecru beige. Spun from 100% pure European flax, its gentle golden-ivory warmth brings effortless brightness to sunny mornings, holidays, and casual weekend plans.',
    stylePairing: 'Looks effortless with olive green trousers, light wash denim, or classic navy chinos.',
    keywords: ['ecru linen shirt', 'beige cream linen shirt', 'pastel yellow linen shirt', 'butter cream pure linen shirt'],
    metaShade: 'a gentle ecru butter yellow',
  },
];

const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const slugOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const launchCollection = RAW.map((p, i) => {
  const name = `${p.color} Pure Linen Shirt`;
  return {
    id: i + 1,
    slug: `${slugOf(p.color)}-pure-linen-shirt-men`,
    name,
    colorName: p.color,
    hex: p.hex,
    skuPrefix: `MAE-${p.sku}`,
    description: p.description,
    stylePairing: p.stylePairing,
    keywords: p.keywords,
    seoTitle: `${name} for Men | ${titleCase(p.shade)} – ${BRAND}`,
    seoDescription: `${name} for men in ${p.metaShade}. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.`,
    imageAlt: `Men wearing ${p.color} ${p.shade} 100% pure European linen shirt by ${BRAND}`,
  };
});
