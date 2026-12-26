// Contributor-chosen groupings. These are the CONTRIBUTOR's words, never an AI or moderator
// verdict. Approval means "eligible for publication", not "species / contamination verified".
export const WILDLIFE_GROUPS = [
  { value: 'birds', label: 'Birds' },
  { value: 'mammals', label: 'Mammals' },
  { value: 'reptiles_amphibians', label: 'Reptiles and amphibians' },
  { value: 'insects', label: 'Insects and other invertebrates' },
  { value: 'plants_fungi', label: 'Plants and fungi' },
  { value: 'other', label: 'Other' },
  { value: 'unknown', label: 'Not sure' },
];

// Categories describe what is VISIBLE, as reported. They are not measurements.
export const POLLUTION_CATEGORIES = [
  { value: 'litter', label: 'Litter' },
  { value: 'dumping', label: 'Dumped waste' },
  { value: 'liquid_visible', label: 'Liquid on the ground or in a drain' },
  { value: 'water_discoloured', label: 'Discoloured water' },
  { value: 'smoke', label: 'Smoke or dust' },
  { value: 'odour', label: 'Smell' },
  { value: 'noise', label: 'Noise' },
  { value: 'other', label: 'Something else' },
];

export const PUBLICATION_PERMISSIONS = [
  { value: 'private', label: 'Keep private (review only)' },
  { value: 'display', label: 'May be displayed on OOH Earth after review' },
];

export const DOMAINS = /** @type {const} */ (['wildlife', 'pollution']);

export const categoryField = (domain) => (domain === 'wildlife' ? 'taxon_group' : 'category');
export const categoriesFor = (domain) =>
  domain === 'wildlife' ? WILDLIFE_GROUPS : POLLUTION_CATEGORIES;
