// Extra patterns a person adds on top of the built-in rules, already compiled.
// The detector and the scan worker both accept them. There is no screen for
// adding them yet, so today every caller passes an empty list.

import type { MaskCategory, MaskConfidence } from "./detector.js";

export interface CompiledPattern {
  /** Position in the list; the span's rule reads "custom:<index>". */
  index: number;
  category: MaskCategory;
  confidence: MaskConfidence;
  /** Must carry the "g" flag. */
  regex: RegExp;
}
