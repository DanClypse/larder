/**
 * Converts text into a URL slug: lowercase ASCII words joined by single hyphens.
 *
 * Accented letters lose their accents (`é` becomes `e`). Characters other than letters and
 * digits act as separators. Leading and trailing separators are dropped.
 * @param {string} text Text to convert, such as a title.
 * @param {object} [options] Optional settings.
 * @param {number} [options.maxLength] Longest slug to return. Cuts at a word boundary.
 * @returns {string} The slug, or an empty string when `text` has no letters or digits.
 * @throws {TypeError} When `text` is not a string.
 * @example
 * slugify('Crème Brûlée Recipes!'); // 'creme-brulee-recipes'
 * slugify('One two three', { maxLength: 7 }); // 'one-two'
 */
export function slugify(text, { maxLength = Infinity } = {}) {
  if (typeof text !== 'string') throw new TypeError('slugify expects a string');

  // Split accented letters into base letter plus accent mark, then drop the marks.
  const ascii = text.normalize('NFKD').replace(/\p{M}/gu, '');

  const slug = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length <= maxLength) return slug;

  // Cut at the last hyphen that fits so no word is split.
  const cut = slug.slice(0, maxLength + 1).lastIndexOf('-');
  return cut > 0 ? slug.slice(0, cut) : slug.slice(0, maxLength);
}
