export interface StyleTrait {
  dimension: string;
  doctorMind: string;
  nonDoctorMind: string;
}

export interface TrapPattern {
  title: string;
  chapters: string;
  howItAppears: string;
  howToAvoid: string;
}

export const ANALYSIS_DISCLAIMER =
  'Because no professor-specific past exam PDF was attached in this session, this analysis models the standard university Digital Image Processing exam blueprint (Gonzalez & Woods: Chapters 2, 3, 4, 5, 6, 8, and 10) alongside alternative first-principles exam styles.';

export const DOCTOR_STYLE_TRAITS: StyleTrait[] = [
  {
    dimension: 'Primary Focus',
    doctorMind: 'Exact lecture definitions, named theorems, standard mask coefficients, and textbook parameter rules.',
    nonDoctorMind: 'Intuition behind why a method works, real-world diagnostic scenarios, and failure modes.',
  },
  {
    dimension: 'Question Stems',
    doctorMind: 'Direct recall, "EXCEPT / NOT / FALSE" stems, exact formula substitutions, and side-by-side method distinctions.',
    nonDoctorMind: 'Inverse reasoning ("Given this artifact, which parameter changed?"), limit behavior, and trade-offs.',
  },
  {
    dimension: 'Trap Design',
    doctorMind: 'Swapping subtle terms (correlation vs convolution, D4 vs D8, spatial vs frequency, LPF vs HPF, lossless vs lossy).',
    nonDoctorMind: 'Testing hidden assumptions (linearity, shift-invariance, periodicity, illumination-reflectance separation, independence).',
  },
  {
    dimension: 'Numerical Style',
    doctorMind: 'Clean exam-friendly numbers: 8-bit image sizes, 3x3 mask outputs, 4-level histogram mapping, padding sizes, entropy/Huffman.',
    nonDoctorMind: 'Sensitivity and scaling reasoning: how doubling D0, changing gamma, increasing filter order n, or adding noise alters outputs.',
  },
  {
    dimension: 'Cross-Chapter Links',
    doctorMind: 'Stays mostly inside one chapter lecture at a time so each exam item maps to a single slide block.',
    nonDoctorMind: 'Connects domains: spatial smoothing vs frequency LPF, noise removal vs edge preservation, color HSI vs gray histogram.',
  },
];

export const COMMON_EXAM_TRAPS: TrapPattern[] = [
  {
    title: 'Bytes vs Bits in Image Memory',
    chapters: 'Ch 2, Ch 8',
    howItAppears: 'Options mix total bits (M×N×k) with total bytes (M×N×k/8) or kilobytes vs kibibytes.',
    howToAvoid: 'Always write units explicitly before multiplying: check whether the stem asks for bits, bytes, KB, or MiB.',
  },
  {
    title: 'm-Adjacency Eliminating Ambiguous Paths',
    chapters: 'Ch 2',
    howItAppears: 'Students assume Dm equals D8 when two diagonal neighbors exist.',
    howToAvoid: 'Check if N4(p) ∩ N4(q) contains any pixel in V. If yes, the diagonal jump is forbidden and Dm grows longer.',
  },
  {
    title: 'Correlation vs Convolution Kernel Rotation',
    chapters: 'Ch 3',
    howItAppears: 'Applying an asymmetric mask directly and calling it convolution without rotating 180 degrees.',
    howToAvoid: 'Symmetric kernels (box, Gaussian, isotropic Laplacian) give identical results; asymmetric ones (Sobel, Prewitt) require a 180° flip for convolution.',
  },
  {
    title: 'DFT Padding Dimensions & Centering',
    chapters: 'Ch 4',
    howItAppears: 'Using P = M + N instead of P ≥ A + C - 1, or forgetting (-1)^(x+y) shifts F(0,0) to the center.',
    howToAvoid: 'For two images A×B and C×D, linear convolution needs P ≥ A+C-1 and Q ≥ B+D-1; for equal sizes M×N, P = 2M and Q = 2N is standard.',
  },
  {
    title: 'Contraharmonic Mean Filter Sign of Q',
    chapters: 'Ch 5',
    howItAppears: 'Reversing which sign removes pepper (dark) noise versus salt (bright) noise.',
    howToAvoid: 'Positive Q eliminates pepper (0-valued) noise; negative Q eliminates salt (high-valued) noise. Q = 0 is arithmetic mean; Q = -1 is harmonic mean.',
  },
  {
    title: 'Equalizing R, G, B Independently vs Intensity I',
    chapters: 'Ch 6',
    howItAppears: 'Assuming per-channel histogram equalization preserves natural hue.',
    howToAvoid: 'Per-channel equalization shifts hue and saturation erratically. Equalize only the Intensity (I) channel in HSI to preserve color fidelity.',
  },
  {
    title: 'Compression Ratio vs Relative Data Redundancy',
    chapters: 'Ch 8',
    howItAppears: 'Confusing RD = 1 − 1/CR with 1/CR (e.g., reporting 0.25 instead of 0.75 when CR = 4).',
    howToAvoid: 'Verify boundary cases: no compression gives CR = 1 → RD = 0; infinite compression gives CR → ∞ → RD → 1.',
  },
  {
    title: 'Otsu Objective & Canny Hysteresis Thresholds',
    chapters: 'Ch 10',
    howItAppears: 'Mixing up maximizing between-class variance with minimizing it, or assuming weak edges are always kept in Canny.',
    howToAvoid: 'Otsu maximizes between-class variance (equivalently minimizes within-class variance). Canny keeps weak edges ONLY if 8-connected to strong edges.',
  },
];

export const COGNITIVE_CATEGORY_GUIDE = [
  {
    key: 'knowledge',
    title: 'Knowledge',
    description: 'Core definitions, standard formulas, filter masks, color models, coding theorems, and canonical parameters.',
  },
  {
    key: 'misunderstanding',
    title: 'Misunderstanding & Traps',
    description: 'Classic exam pitfalls, subtle wording inversions, unit traps, sign flips, and commonly confused pairs.',
  },
  {
    key: 'conceptual',
    title: 'Conceptual',
    description: 'First-principles reasoning, trade-offs between quality and complexity, asymptotic limits, and diagnostic scenarios.',
  },
  {
    key: 'problem-solving',
    title: 'Problem Solving',
    description: 'Worked quantitative items: pixel distances, memory, histogram mapping, filtering, DFT sizing, PSNR, entropy, Huffman, and Hough/Otsu.',
  },
] as const;
