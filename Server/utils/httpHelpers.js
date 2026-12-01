export function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function generateUniqueSlug(title, existingPosts = []) {
  const baseSlug = slugify(title) || `post-${Date.now()}`;
  const existingSlugs = new Set(existingPosts.map((post) => post.slug?.toLowerCase()));

  if (!existingSlugs.has(baseSlug.toLowerCase())) return baseSlug;

  let counter = 1;
  while (existingSlugs.has(`${baseSlug}-${counter}`.toLowerCase())) {
    counter += 1;
  }
  return `${baseSlug}-${counter}`;
}
