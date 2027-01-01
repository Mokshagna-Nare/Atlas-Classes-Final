import { createContext, useContext } from 'react';

/**
 * What the landing page may promise. A section, card or FAQ answer that depends on a feature
 * stays hidden until its switch is true. Turn a switch on in the same change that makes the
 * feature work, never before. Admins can see the page with everything on at /#/preview/landing.
 */
export const LIVE_FEATURES = {
  /** +4 / −1 / 0 marking in online tests, results and ranks */
  marking: false,
  /** Weekly plans that are saved and visible to the institute */
  weeklyPlans: false,
  /** Institute logo on PDF and Word papers */
  brandedPapers: false,
  /** Paper Sets A–D, each with its own answer key */
  paperSets: false,
  /** Parent reports by WhatsApp or PDF */
  parentReports: false,
  /** Practice tests for students without an institute */
  freePractice: false,
  /** Rank and college predictor. Runs on the page itself with published 2026 data: see predictor.ts */
  predictor: true,
  /** Programmes for Classes 11–12 and PU colleges */
  seniorClasses: false,
  /** Real numbers and quotes (also needs PROOF filled in: see Proof.tsx) */
  proof: false,
};

export type Features = typeof LIVE_FEATURES & { /** Admin preview of the complete page */ preview: boolean };

export const ALL_FEATURES: Features = {
  ...(Object.fromEntries(Object.keys(LIVE_FEATURES).map(key => [key, true])) as typeof LIVE_FEATURES),
  preview: true,
};

export const FeaturesContext = createContext<Features>({ ...LIVE_FEATURES, preview: false });
export const useFeatures = () => useContext(FeaturesContext);
