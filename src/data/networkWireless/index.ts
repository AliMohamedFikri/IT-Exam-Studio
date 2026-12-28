import { ChapterMeta, ChapterNumber, ExamDefinition, Question } from '../../types/exam';
import { NW_CHAPTER_2_QUESTIONS } from './ch2';
import { NW_CHAPTER_3_QUESTIONS } from './ch3';
import { NW_CHAPTER_4_QUESTIONS } from './ch4';
import { NW_CHAPTER_5_QUESTIONS } from './ch5';

export const NW_SUBJECT_ID = 'subject-network-wireless';

export const NW_CHAPTER_ORDER: ChapterNumber[] = [2, 3, 4, 5];

export const NW_CHAPTER_META: Partial<Record<ChapterNumber, ChapterMeta>> = {
  2: {
    number: 2,
    title: 'Introduction to Mobile Networks',
    shortTitle: 'Mobile Networks',
    summary:
      'Cellular hierarchy (PLMN, MSC Region, LA, Cell), MS/SIM/IMSI/IMEI/TMSI/Ki identities, Classmark, BSS configurations, NSS, HLR/VLR, AUC, EIR, and OSS.',
    keyTopics: ['PLMN & LAI', 'IMSI / IMEI / TMSI', 'MS Classmark', 'BSS & Handovers', 'HLR / VLR / MSRN', 'EIR & OSS'],
    recommendedMinutes: 60,
  },
  3: {
    number: 3,
    title: 'GSM Architecture & Operations',
    shortTitle: 'GSM',
    summary:
      'GSM hierarchical addressing, TMSI vs P-TMSI, SIM PIN/PUK and Ki protection, BSC vs MSC handovers, intra-VLR vs inter-VLR location updates, and OMC-R/OMC-S.',
    keyTopics: ['BSC & Location Areas', 'TMSI vs P-TMSI', 'Location Updates', 'Daisy Chain BSS', 'HLR / VLR / AUC', 'OMC-R vs OMC-S'],
    recommendedMinutes: 45,
  },
  4: {
    number: 4,
    title: 'LTE & 5G Architecture',
    shortTitle: 'LTE & 5G',
    summary:
      'E-UTRAN and eNodeB flat RAN (BBU + RRH), 5G gNodeB CU/DU/RU split (Fronthaul, Midhaul, Backhaul), EPC nodes (MME, S-GW, P-GW, HSS, PCRF), and S1/X2/S6a/S11/S5/SGi/Uu interfaces.',
    keyTopics: ['E-UTRAN & eNodeB', 'BBU / RRH & CU / DU / RU', 'EPC (MME, S-GW, P-GW)', 'HSS & PCRF', 'S1 / X2 / S6a / S11 / S5 / SGi', 'Beamforming'],
    recommendedMinutes: 45,
  },
  5: {
    number: 5,
    title: 'IEEE 802.11 WLAN',
    shortTitle: 'IEEE 802.11 WLAN',
    summary:
      'IEEE 802.11 MAC/PHY & Wi-Fi Alliance, STA/AP/Portal/DS, SSID/BSSID/BSA, Infrastructure BSS vs IBSS vs ESS, 802.11 services, MSDU/MPDU, OFDM, FHSS/DSSS, and MIMO.',
    keyTopics: ['Wi-Fi Alliance & Bands', 'BSS / IBSS / ESS & DS', '802.11 Services', 'MSDU vs MPDU', 'OFDM, FHSS & DSSS', 'SIMO / MISO / MIMO'],
    recommendedMinutes: 45,
  },
};

export const NW_ALL_QUESTIONS: Question[] = [
  ...NW_CHAPTER_2_QUESTIONS,
  ...NW_CHAPTER_3_QUESTIONS,
  ...NW_CHAPTER_4_QUESTIONS,
  ...NW_CHAPTER_5_QUESTIONS,
];

export const NW_QUESTIONS_BY_ID: Record<string, Question> = Object.fromEntries(
  NW_ALL_QUESTIONS.map((q) => [q.id, q]),
);

export const NW_QUESTIONS_BY_CHAPTER: Partial<Record<ChapterNumber, Question[]>> = {
  2: NW_CHAPTER_2_QUESTIONS,
  3: NW_CHAPTER_3_QUESTIONS,
  4: NW_CHAPTER_4_QUESTIONS,
  5: NW_CHAPTER_5_QUESTIONS,
};

/**
 * Chapter exams only (Chapters 2, 3, 4, 5). Final module exams are intentionally
 * omitted until Chapter 1 MCQs are added.
 */
export const NW_CHAPTER_EXAMS: ExamDefinition[] = NW_CHAPTER_ORDER.map((chapter) => {
  const meta = NW_CHAPTER_META[chapter]!;
  const qs = NW_QUESTIONS_BY_CHAPTER[chapter] ?? [];
  return {
    id: `nw-chapter-${chapter}`,
    subjectId: NW_SUBJECT_ID,
    kind: 'chapter',
    title: `Chapter ${chapter}: ${meta.title}`,
    subtitle: `${qs.length} questions · Multiple Choice (MCQ) · ${meta.recommendedMinutes} min`,
    chapter,
    recommendedMinutes: meta.recommendedMinutes,
    questionIds: qs.map((q) => q.id),
    isBuiltIn: true,
  };
});
