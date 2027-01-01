/** Plain definitions shown behind info icons. Keep them in step with the backend. */
export const GLOSSARY = {
  threat:
    'From 0 to 100. Combines the share of conflict events (40%), the average Goldstein score (35%) and the tone of coverage (25%). The change is week over week; a dash marks countries outside the 20 busiest, which are the only ones compared.',
  goldstein:
    'From −10 to +10. How strongly an event of this type tends to destabilize (−) or stabilize (+) a country.',
  tone: 'The average mood of the coverage. Below zero is negative, above zero is positive; most news sits between −5 and +5.',
  unusual:
    'Either at least twice the country’s usual daily events, or a pattern the nightly model finds out of character.',
} as const;
