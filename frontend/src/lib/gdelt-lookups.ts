export const QUAD_CLASS_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: 'Verbal cooperation',  color: 'var(--color-coop)' },
  2: { label: 'Material cooperation', color: 'var(--color-coop)' },
  3: { label: 'Verbal conflict',      color: 'var(--color-caution)' },
  4: { label: 'Material conflict',    color: 'var(--color-conflict)' },
};

export const CAMEO_ROOT_LABELS: Record<string, string> = {
  '01': 'Make public statement',
  '02': 'Appeal',
  '03': 'Express intent to cooperate',
  '04': 'Consult',
  '05': 'Engage in diplomatic cooperation',
  '06': 'Engage in material cooperation',
  '07': 'Provide aid',
  '08': 'Yield',
  '09': 'Investigate',
  '10': 'Demand',
  '11': 'Disapprove',
  '12': 'Reject',
  '13': 'Threaten',
  '14': 'Protest',
  '15': 'Exhibit military posture',
  '16': 'Reduce relations',
  '17': 'Coerce',
  '18': 'Assault',
  '19': 'Fight',
  '20': 'Use unconventional mass violence',
};

/** What happened, in CAMEO's words, falling back to the lead theme. */
export function eventLabel(event: { event_root_code?: string; themes?: string[] }): string {
  const label = event.event_root_code && CAMEO_ROOT_LABELS[event.event_root_code];
  return label || (event.themes?.[0] ? cleanGkgTheme(event.themes[0]) : 'Event');
}

/** CAMEO's longer phrases, cut down for a table column. */
const SHORT_LABELS: Record<string, string> = {
  '03': 'Intent to cooperate',
  '05': 'Diplomacy',
  '06': 'Material cooperation',
  '15': 'Military posture',
  '20': 'Mass violence',
};

export const shortEventLabel = (event: { event_root_code?: string; themes?: string[] }) =>
  SHORT_LABELS[event.event_root_code ?? ''] ?? eventLabel(event);

export const CATEGORY_ROOT_CODES: Record<string, string[] | null> = {
  ALL: null,
  CONFLICT: ['18', '19', '20'],
  DIPLOMACY: ['01', '02', '03'],
  COOPERATION: ['04', '05', '06', '07', '08'],
  PRESSURE: ['09', '10', '11', '12', '13'],
};

export const ACTOR_TYPE_LABELS: Record<string, string> = {
  'GOV': 'Government',
  'MIL': 'Military',
  'REB': 'Rebel',
  'MED': 'Media',
  'NGO': 'NGO',
  'IGO': 'Intergovernmental Org',
  'CVL': 'Civilian',
  'OPP': 'Political Opposition',
  'BUS': 'Business',
  'CRM': 'Criminal',
  'UAF': 'Unaffiliated Armed Forces',
  'AGR': 'Agriculture',
  'EDU': 'Education',
  'ELI': 'Elite',
  'ENV': 'Environment',
  'HLH': 'Health',
  'LAB': 'Labor',
  'LEG': 'Legislature',
  'REL': 'Religion',
  'SOC': 'Social',
  'SPY': 'Intelligence',
  'JUD': 'Judiciary',
  'MOD': 'Moderate',
  'RAD': 'Radical',
  'REF': 'Refugee',
  'SET': 'Settler',
  'VET': 'Veteran',
};

/** Frequent GKG codes with no separator to split on. */
const RUN_TOGETHER: Record<string, string> = {
  ARMEDCONFLICT: 'Armed conflict',
  MEDIA_MSM: 'Mainstream media',
};

/** "USA, Government", or null when GDELT identified neither. */
export function actorText(country?: string, typeCode?: string, type?: string): string | null {
  const role = typeCode ? ACTOR_TYPE_LABELS[typeCode] ?? typeCode : type;
  return [country, role].filter(Boolean).join(', ') || null;
}

export function cleanGkgTheme(raw: string): string {
  // Remove known prefixes (order matters — longer/more specific first)
  const prefixes = [
    'WB_\\d+_',
    'CRISISLEX_C\\d+_',
    'CRISISLEX_',
    'FNCACT_',
    'EPU_POLICY_',
    'EPU_',
    'SOC_',
    'ENV_',
    'ECON_',
    'MED_',
    'TAX_FNCACT_',
    'TAX_',
    'USPEC_',
    'UNGP_',
  ];
  if (RUN_TOGETHER[raw]) return RUN_TOGETHER[raw];
  let clean = raw;
  for (const prefix of prefixes) {
    clean = clean.replace(new RegExp(`^${prefix}`, 'i'), '');
  }
  const words = clean.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
