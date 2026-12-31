export type Locale = "en" | "hi";

type Triple<T> = readonly [T, T, T];
type TitledText = { title: string; text: string };

/** Text used inside the rebuilt app screens. Sample data only. */
export type ScreenText = {
  headerDate: string;
  pickerDate: string;
  today: string;
  tomorrow: string;
  missed: string;
  noMissed: string;
  prev: string;
  next: string;
  stages: { bail: string; evidence: string; arguments: string };
  dates: { d3Dec: string; d9Dec: string; d12Dec: string; d18Dec: string; d31Dec: string; d1Jan: string };
  casesTitle: string;
  casesCount: string;
  filters: { all: string; active: string; adjourned: string; stay: string; disposed: string };
  noCases: string;
  totalAgreed: string;
  collected: string;
  pending: string;
  receiptCount: string;
  feeStatus: string;
  caseCount: string;
  agreed: string;
  due: string;
  settled: string;
  receipts: string;
  receiptMeta: string;
  addTitle: string;
  addOptions: Triple<TitledText>;
  labels: { day: string; cases: string; fees: string; add: string; dayFilter: string; caseFilter: string };
};

export type Dictionary = {
  meta: { title: string; description: string };
  nav: {
    home: string;
    features: string;
    pricing: string;
    faq: string;
    contact: string;
    signIn: string;
    language: string;
    main: string;
    skip: string;
  };
  hero: {
    /** The title is split so the accent word can be underlined. */
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    subtitle: string;
    start: string;
    whatsapp: string;
    note: string;
    illustrationAlt: string;
    sample: string;
    feesTitle: string;
    feesCaption: string;
    months: readonly [string, string, string, string, string];
    listTitle: string;
  };
  benefits: { title: string; items: Triple<TitledText & { alt: string }> };
  features: {
    title: string;
    tabsLabel: string;
    previous: string;
    next: string;
    modules: readonly [FeatureModule, FeatureModule, FeatureModule, FeatureModule];
    causeList: { title: string; rows: Triple<string> };
    documents: { title: string; items: Triple<string> };
    reminderMessage: { title: string; text: string };
    reminder: { title: string; task: string; when: string };
  };
  pricing: {
    title: string;
    subtitle: string;
    /** Keyed by the number of months in the plan. */
    planNames: Record<1 | 2 | 6 | 12, string>;
    perMonth: (amount: number, exact: boolean) => string;
    saving: (amount: number) => string;
    monthly: string;
    bestValue: string;
    choose: string;
    chooseLabel: (plan: string) => string;
  };
  guide: { title: string; text: string; button: string; illustrationAlt: string };
  faq: { title: string; items: readonly { question: string; answer: string }[] };
  appCard: { title: string; text: string; button: string };
  final: { title: string; text: string; illustrationAlt: string };
  footer: {
    quickLinks: string;
    account: string;
    coreFeatures: string;
    contact: string;
    joinFree: string;
    features: readonly string[];
    tagline: string;
  };
  mobileBar: { label: string; chat: string };
  notFound: { title: string; text: string; back: string };
  screens: ScreenText;
};

export type FeatureModule = { name: string; items: Triple<TitledText> };
