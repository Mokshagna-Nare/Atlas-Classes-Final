// Question source names ("NCERT", "JEE Main PYQ", a file name…), shared by every source
// filter and picker.

/**
 * Tidies a source for showing and saving: trims, collapses spaces and removes maths markers.
 * The Word importer reads an underscore in a file name as a subscript, so
 * "5_Linear Inequalities.pdf" arrives as "5[SUB]L[/SUB]inear Inequalities.pdf".
 */
export const cleanSource = (value: string | null | undefined) =>
  (value ?? '')
    .replace(/\[SUB\]/g, ' ')
    .replace(/\[\/SUB\]|\[\/?SUP\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** A–Z, with numbers in counting order: Page 2 comes before Page 10. */
export const compareSources = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
