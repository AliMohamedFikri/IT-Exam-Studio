import { ChapterMeta, ChapterNumber, Question } from '../../types/exam';
import { CHAPTER_2_QUESTIONS } from './ch2';
import { CHAPTER_3_QUESTIONS } from './ch3';
import { CHAPTER_4_QUESTIONS } from './ch4';
import { CHAPTER_5_QUESTIONS } from './ch5';
import { CHAPTER_6_QUESTIONS } from './ch6';
import { CHAPTER_8_QUESTIONS } from './ch8';
import { CHAPTER_10_QUESTIONS } from './ch10';

export const CHAPTER_ORDER: ChapterNumber[] = [2, 3, 4, 5, 6, 8, 10];

export const CHAPTER_META: Record<ChapterNumber, ChapterMeta> = {
  2: {
    number: 2,
    title: 'Digital Image Fundamentals',
    shortTitle: 'Fundamentals',
    summary: 'Human visual perception, EM spectrum, sampling, quantization, interpolation, adjacency, distance metrics, and noise averaging.',
    keyTopics: ['EM Spectrum', 'Weber Ratio', 'Sampling & Quantization', '4/8/m-Adjacency', 'De/D4/D8/Dm', 'Bilinear & Bicubic'],
    recommendedMinutes: 60,
  },
  3: {
    number: 3,
    title: 'Intensity Transformations & Spatial Filtering',
    shortTitle: 'Spatial Filtering',
    summary: 'Negative, log, gamma, bit-plane slicing, histogram equalization & matching, correlation vs convolution, smoothing, Laplacian, and Sobel.',
    keyTopics: ['Log & Gamma', 'Histogram Equalization', 'Correlation vs Convolution', 'Box/Gaussian/Median', 'Laplacian', 'Unsharp & Highboost'],
    recommendedMinutes: 60,
  },
  4: {
    number: 4,
    title: 'Filtering in the Frequency Domain',
    shortTitle: 'Frequency Domain',
    summary: '2D DFT/FFT, centering, convolution theorem, padding & aliasing, Ideal/Butterworth/Gaussian filters, notch, and homomorphic filtering.',
    keyTopics: ['2D DFT & Centering', 'Nyquist & Aliasing', 'Zero Padding', 'ILPF / BLPF / GLPF', 'Highpass & Ringing', 'Homomorphic'],
    recommendedMinutes: 60,
  },
  5: {
    number: 5,
    title: 'Image Restoration & Reconstruction',
    shortTitle: 'Restoration',
    summary: 'Degradation models, noise PDFs, mean & contraharmonic filters, adaptive median, notch filtering, inverse/Wiener/CLS, and CT Radon reconstruction.',
    keyTopics: ['Noise PDFs', 'Contraharmonic Q', 'Alpha-Trimmed', 'Adaptive Median', 'Inverse vs Wiener', 'Radon & FBP'],
    recommendedMinutes: 60,
  },
  6: {
    number: 6,
    title: 'Color Image Processing',
    shortTitle: 'Color Processing',
    summary: 'Colorimetry, CIE chromaticity, RGB/CMY/CMYK/HSI conversions, pseudocolor, color slicing, equalization in HSI, and vector gradients.',
    keyTopics: ['CIE Chromaticity', 'RGB ↔ CMY/CMYK', 'RGB ↔ HSI', 'Pseudocolor', 'Color Equalization', 'DiZenzo Gradient'],
    recommendedMinutes: 60,
  },
  8: {
    number: 8,
    title: 'Image Compression',
    shortTitle: 'Compression',
    summary: 'Redundancies, compression ratio & R_D, MSE/PSNR, Shannon entropy, Huffman, Golomb, arithmetic, LZW, RLC, DPCM, JPEG DCT, and wavelets.',
    keyTopics: ['C_R & R_D', 'Entropy & Huffman', 'Arithmetic & LZW', 'RLC & DPCM', 'JPEG DCT Pipeline', 'PSNR & Wavelets'],
    recommendedMinutes: 60,
  },
  10: {
    number: 10,
    title: 'Image Segmentation',
    shortTitle: 'Segmentation',
    summary: 'Point, line, and edge detection, Marr-Hildreth LoG, Canny hysteresis, Hough transform, iterative & Otsu thresholding, region growing, and quadtree.',
    keyTopics: ['Point/Line Masks', 'Marr-Hildreth LoG', 'Canny Detector', 'Hough (ρ, θ)', 'Otsu Thresholding', 'Split & Merge'],
    recommendedMinutes: 60,
  },
};

export const ALL_QUESTIONS: Question[] = [
  ...CHAPTER_2_QUESTIONS,
  ...CHAPTER_3_QUESTIONS,
  ...CHAPTER_4_QUESTIONS,
  ...CHAPTER_5_QUESTIONS,
  ...CHAPTER_6_QUESTIONS,
  ...CHAPTER_8_QUESTIONS,
  ...CHAPTER_10_QUESTIONS,
];

export const QUESTIONS_BY_ID: Record<string, Question> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q]),
);

export const QUESTIONS_BY_CHAPTER: Record<ChapterNumber, Question[]> = {
  2: CHAPTER_2_QUESTIONS,
  3: CHAPTER_3_QUESTIONS,
  4: CHAPTER_4_QUESTIONS,
  5: CHAPTER_5_QUESTIONS,
  6: CHAPTER_6_QUESTIONS,
  8: CHAPTER_8_QUESTIONS,
  10: CHAPTER_10_QUESTIONS,
};
