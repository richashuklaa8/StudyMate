import type { PaletteId } from "../types/studymate";
import type { ResolvedMode } from "./colorUtils";

export interface PaletteTokens {
  colorScheme: ResolvedMode;
  bgCanvas: string;
  bgSubtle: string;
  bgSidebar: string;
  bgSurface: string;
  bgElevated: string;
  bgHover: string;
  bgActive: string;
  bgGlass: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;

  accentPrimary: string;
  accentHover: string;
  accentSoft: string;
  accentSoftHover: string;
  accentSecondary: string;
  accentContrast: string;
  focusRing: string;

  statusSuccess: string;
  statusSuccessSoft: string;
  statusWarning: string;
  statusWarningSoft: string;
  statusDanger: string;
  statusDangerSoft: string;
  statusInfo: string;
  statusInfoSoft: string;

  highlightBg: string;
  ambientGlow: string;

  shadowXs: string;
  shadowSm: string;
  shadowMd: string;
  shadowLg: string;
}

export interface PaletteDefinition {
  id: PaletteId;
  name: string;
  badge?: string;
  description: string;
  recommendedAccents: string[];
  light: PaletteTokens;
  dark: PaletteTokens;
}

export const PALETTES: PaletteDefinition[] = [
  {
    id: "monochrome",
    name: "Monochrome",
    badge: "Default",
    description: "Clean whites, layered soft greys, charcoal typography, and restrained neutral accents.",
    recommendedAccents: ["#1f1f23", "#4b5563", "#3f6d4e", "#1d6fa5"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f6f6f7",
      bgSubtle: "#efefef",
      bgSidebar: "#efefef",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#e6e6e8",
      bgActive: "#dcdce0",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#18181b",
      textSecondary: "#4a4a52",
      textMuted: "#62626c",
      textInverse: "#ffffff",

      borderSubtle: "rgba(24, 24, 27, 0.08)",
      borderDefault: "rgba(24, 24, 27, 0.14)",
      borderStrong: "rgba(24, 24, 27, 0.24)",

      accentPrimary: "#1f1f23",
      accentHover: "#34343b",
      accentSoft: "rgba(31, 31, 35, 0.09)",
      accentSoftHover: "rgba(31, 31, 35, 0.16)",
      accentSecondary: "#52525b",
      accentContrast: "#ffffff",
      focusRing: "#1f1f23",

      statusSuccess: "#256d42",
      statusSuccessSoft: "rgba(37, 109, 66, 0.11)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.11)",
      statusDanger: "#b33232",
      statusDangerSoft: "rgba(179, 50, 50, 0.10)",
      statusInfo: "#2b5d8f",
      statusInfoSoft: "rgba(43, 93, 143, 0.10)",

      highlightBg: "rgba(235, 198, 92, 0.34)",
      ambientGlow: "none",

      shadowXs: "0 1px 2px rgba(24, 24, 27, 0.04)",
      shadowSm: "0 2px 8px rgba(24, 24, 27, 0.05)",
      shadowMd: "0 10px 26px rgba(24, 24, 27, 0.08)",
      shadowLg: "0 18px 42px rgba(24, 24, 27, 0.12)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#111113",
      bgSubtle: "#17171a",
      bgSidebar: "#17171a",
      bgSurface: "#1d1d21",
      bgElevated: "#242429",
      bgHover: "#2b2b31",
      bgActive: "#34343c",
      bgGlass: "rgba(29, 29, 33, 0.85)",

      textPrimary: "#f3f3f5",
      textSecondary: "#b6b6c0",
      textMuted: "#92929e",
      textInverse: "#111113",

      borderSubtle: "rgba(243, 243, 245, 0.08)",
      borderDefault: "rgba(243, 243, 245, 0.14)",
      borderStrong: "rgba(243, 243, 245, 0.24)",

      accentPrimary: "#e4e4e7",
      accentHover: "#f4f4f5",
      accentSoft: "rgba(228, 228, 231, 0.13)",
      accentSoftHover: "rgba(228, 228, 231, 0.21)",
      accentSecondary: "#a1a1aa",
      accentContrast: "#111113",
      focusRing: "#e4e4e7",

      statusSuccess: "#4ade80",
      statusSuccessSoft: "rgba(74, 222, 128, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f87171",
      statusDangerSoft: "rgba(248, 113, 113, 0.14)",
      statusInfo: "#72b7fc",
      statusInfoSoft: "rgba(114, 183, 252, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow: "none",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.28)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.34)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.48)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.62)",
    },
  },
  {
    id: "sage-garden",
    name: "Sage Garden",
    badge: "Morning Studio",
    description: "Warm ivory canvas, botanical sage green, and calm studio surfaces.",
    recommendedAccents: ["#3f6d4e", "#2d6a62", "#5a7a3e", "#6b5b3e"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f8f6f1",
      bgSubtle: "#f1ede4",
      bgSidebar: "#f1ede4",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#eae5da",
      bgActive: "#e2dcd0",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#1e2420",
      textSecondary: "#465149",
      textMuted: "#5c6860",
      textInverse: "#ffffff",

      borderSubtle: "rgba(30, 36, 32, 0.09)",
      borderDefault: "rgba(30, 36, 32, 0.15)",
      borderStrong: "rgba(30, 36, 32, 0.25)",

      accentPrimary: "#3f6d4e",
      accentHover: "#335940",
      accentSoft: "rgba(63, 109, 78, 0.12)",
      accentSoftHover: "rgba(63, 109, 78, 0.20)",
      accentSecondary: "#5d8469",
      accentContrast: "#ffffff",
      focusRing: "#3f6d4e",

      statusSuccess: "#256d42",
      statusSuccessSoft: "rgba(37, 109, 66, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b33232",
      statusDangerSoft: "rgba(179, 50, 50, 0.11)",
      statusInfo: "#245d8f",
      statusInfoSoft: "rgba(36, 93, 143, 0.11)",

      highlightBg: "rgba(235, 198, 92, 0.36)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(63, 109, 78, 0.06), transparent 48%)",

      shadowXs: "0 1px 2px rgba(30, 36, 32, 0.04)",
      shadowSm: "0 2px 8px rgba(30, 36, 32, 0.05), 0 1px 2px rgba(30, 36, 32, 0.04)",
      shadowMd: "0 10px 26px rgba(30, 36, 32, 0.08), 0 2px 6px rgba(30, 36, 32, 0.04)",
      shadowLg: "0 18px 42px rgba(30, 36, 32, 0.12)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#101412",
      bgSubtle: "#151b18",
      bgSidebar: "#151b18",
      bgSurface: "#1b221e",
      bgElevated: "#222b26",
      bgHover: "#28332d",
      bgActive: "#303d36",
      bgGlass: "rgba(27, 34, 30, 0.84)",

      textPrimary: "#eef3ef",
      textSecondary: "#b8c4bc",
      textMuted: "#91a096",
      textInverse: "#101412",

      borderSubtle: "rgba(238, 243, 239, 0.08)",
      borderDefault: "rgba(238, 243, 239, 0.14)",
      borderStrong: "rgba(238, 243, 239, 0.24)",

      accentPrimary: "#74c691",
      accentHover: "#89d2a3",
      accentSoft: "rgba(116, 198, 145, 0.16)",
      accentSoftHover: "rgba(116, 198, 145, 0.25)",
      accentSecondary: "#97d8ae",
      accentContrast: "#0f1511",
      focusRing: "#74c691",

      statusSuccess: "#5ee08e",
      statusSuccessSoft: "rgba(94, 224, 142, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f98080",
      statusDangerSoft: "rgba(249, 128, 128, 0.14)",
      statusInfo: "#72b7fc",
      statusInfoSoft: "rgba(114, 183, 252, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow: "radial-gradient(circle at 16% 0%, rgba(116, 198, 145, 0.09), transparent 46%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.24)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.30)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.44)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.56)",
    },
  },
  {
    id: "midnight-focus",
    name: "Midnight Focus",
    badge: "Original Dark",
    description: "Deep charcoal, midnight navy surfaces, and muted violet-blue accents.",
    recommendedAccents: ["#9d91fa", "#60a5fa", "#5ec489", "#f47292"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f5f6fb",
      bgSubtle: "#eceef6",
      bgSidebar: "#eceef6",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#e2e5f1",
      bgActive: "#d8dcf0",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#171a26",
      textSecondary: "#454c63",
      textMuted: "#5e6680",
      textInverse: "#ffffff",

      borderSubtle: "rgba(23, 26, 38, 0.09)",
      borderDefault: "rgba(23, 26, 38, 0.15)",
      borderStrong: "rgba(23, 26, 38, 0.26)",

      accentPrimary: "#5848c8",
      accentHover: "#4839b3",
      accentSoft: "rgba(88, 72, 200, 0.12)",
      accentSoftHover: "rgba(88, 72, 200, 0.20)",
      accentSecondary: "#3d6fe0",
      accentContrast: "#ffffff",
      focusRing: "#5848c8",

      statusSuccess: "#236f45",
      statusSuccessSoft: "rgba(35, 111, 69, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b33232",
      statusDangerSoft: "rgba(179, 50, 50, 0.11)",
      statusInfo: "#245ca8",
      statusInfoSoft: "rgba(36, 92, 168, 0.11)",

      highlightBg: "rgba(235, 198, 92, 0.34)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(88, 72, 200, 0.06), transparent 46%)",

      shadowXs: "0 1px 2px rgba(23, 26, 38, 0.05)",
      shadowSm: "0 2px 8px rgba(23, 26, 38, 0.06)",
      shadowMd: "0 10px 26px rgba(23, 26, 38, 0.09)",
      shadowLg: "0 18px 42px rgba(23, 26, 38, 0.13)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#0f1117",
      bgSubtle: "#141822",
      bgSidebar: "#141822",
      bgSurface: "#181d2a",
      bgElevated: "#1f2536",
      bgHover: "#252c40",
      bgActive: "#2b334a",
      bgGlass: "rgba(24, 29, 42, 0.80)",

      textPrimary: "#f0f3f9",
      textSecondary: "#b8c1d6",
      textMuted: "#909cb6",
      textInverse: "#0f1117",

      borderSubtle: "rgba(240, 243, 249, 0.08)",
      borderDefault: "rgba(240, 243, 249, 0.14)",
      borderStrong: "rgba(240, 243, 249, 0.24)",

      accentPrimary: "#9d91fa",
      accentHover: "#b0a6fc",
      accentSoft: "rgba(157, 145, 250, 0.16)",
      accentSoftHover: "rgba(157, 145, 250, 0.25)",
      accentSecondary: "#60a5fa",
      accentContrast: "#0f1117",
      focusRing: "#9d91fa",

      statusSuccess: "#4ade80",
      statusSuccessSoft: "rgba(74, 222, 128, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f87171",
      statusDangerSoft: "rgba(248, 113, 113, 0.14)",
      statusInfo: "#60a5fa",
      statusInfoSoft: "rgba(96, 165, 250, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow:
        "radial-gradient(circle at 15% -5%, rgba(139, 124, 246, 0.12), transparent 45%), radial-gradient(circle at 85% 0%, rgba(96, 165, 250, 0.08), transparent 40%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.24)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.30)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.44)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.58)",
    },
  },
  {
    id: "lavender-dream",
    name: "Lavender Dream",
    description: "Soft lavender tint, muted violet surfaces, and gentle purple accents.",
    recommendedAccents: ["#6a4cc2", "#8250b8", "#5065c2", "#a84c88"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f6f3fb",
      bgSubtle: "#ede7f6",
      bgSidebar: "#ede7f6",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#e4dcf0",
      bgActive: "#dad0ea",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#221c2e",
      textSecondary: "#504665",
      textMuted: "#675c7f",
      textInverse: "#ffffff",

      borderSubtle: "rgba(34, 28, 46, 0.09)",
      borderDefault: "rgba(34, 28, 46, 0.15)",
      borderStrong: "rgba(34, 28, 46, 0.25)",

      accentPrimary: "#6a4cc2",
      accentHover: "#583cad",
      accentSoft: "rgba(106, 76, 194, 0.12)",
      accentSoftHover: "rgba(106, 76, 194, 0.20)",
      accentSecondary: "#8a6ed6",
      accentContrast: "#ffffff",
      focusRing: "#6a4cc2",

      statusSuccess: "#256d47",
      statusSuccessSoft: "rgba(37, 109, 71, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b33245",
      statusDangerSoft: "rgba(179, 50, 69, 0.11)",
      statusInfo: "#375ea6",
      statusInfoSoft: "rgba(55, 94, 166, 0.11)",

      highlightBg: "rgba(235, 198, 92, 0.34)",
      ambientGlow: "radial-gradient(circle at 20% 0%, rgba(106, 76, 194, 0.07), transparent 46%)",

      shadowXs: "0 1px 2px rgba(34, 28, 46, 0.04)",
      shadowSm: "0 2px 8px rgba(34, 28, 46, 0.06)",
      shadowMd: "0 10px 26px rgba(34, 28, 46, 0.09)",
      shadowLg: "0 18px 42px rgba(34, 28, 46, 0.13)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#12101a",
      bgSubtle: "#181524",
      bgSidebar: "#181524",
      bgSurface: "#201c2e",
      bgElevated: "#272238",
      bgHover: "#2f2944",
      bgActive: "#383150",
      bgGlass: "rgba(32, 28, 46, 0.84)",

      textPrimary: "#f3f0fa",
      textSecondary: "#c4bad9",
      textMuted: "#9d92b8",
      textInverse: "#12101a",

      borderSubtle: "rgba(243, 240, 250, 0.08)",
      borderDefault: "rgba(243, 240, 250, 0.14)",
      borderStrong: "rgba(243, 240, 250, 0.25)",

      accentPrimary: "#b69ef9",
      accentHover: "#c5b2fb",
      accentSoft: "rgba(182, 158, 249, 0.16)",
      accentSoftHover: "rgba(182, 158, 249, 0.25)",
      accentSecondary: "#d1bbfc",
      accentContrast: "#141020",
      focusRing: "#b69ef9",

      statusSuccess: "#5ee094",
      statusSuccessSoft: "rgba(94, 224, 148, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f98096",
      statusDangerSoft: "rgba(249, 128, 150, 0.14)",
      statusInfo: "#8cb4fc",
      statusInfoSoft: "rgba(140, 180, 252, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(182, 158, 249, 0.10), transparent 46%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.26)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.32)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.46)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.60)",
    },
  },
  {
    id: "ocean-breeze",
    name: "Ocean Breeze",
    description: "Cool whites, powder blue surfaces, and soft sky-blue accents.",
    recommendedAccents: ["#1d6fa5", "#1c7b82", "#2d5ec2", "#476a8c"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f4f8fb",
      bgSubtle: "#e8f1f8",
      bgSidebar: "#e8f1f8",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#dce8f2",
      bgActive: "#cfe0ee",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#15222e",
      textSecondary: "#3d5266",
      textMuted: "#54697d",
      textInverse: "#ffffff",

      borderSubtle: "rgba(21, 34, 46, 0.09)",
      borderDefault: "rgba(21, 34, 46, 0.15)",
      borderStrong: "rgba(21, 34, 46, 0.25)",

      accentPrimary: "#1d6fa5",
      accentHover: "#165b88",
      accentSoft: "rgba(29, 111, 165, 0.12)",
      accentSoftHover: "rgba(29, 111, 165, 0.20)",
      accentSecondary: "#408cc0",
      accentContrast: "#ffffff",
      focusRing: "#1d6fa5",

      statusSuccess: "#1f704c",
      statusSuccessSoft: "rgba(31, 112, 76, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b33232",
      statusDangerSoft: "rgba(179, 50, 50, 0.11)",
      statusInfo: "#1d6fa5",
      statusInfoSoft: "rgba(29, 111, 165, 0.12)",

      highlightBg: "rgba(235, 198, 92, 0.34)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(29, 111, 165, 0.07), transparent 48%)",

      shadowXs: "0 1px 2px rgba(21, 34, 46, 0.04)",
      shadowSm: "0 2px 8px rgba(21, 34, 46, 0.06)",
      shadowMd: "0 10px 26px rgba(21, 34, 46, 0.09)",
      shadowLg: "0 18px 42px rgba(21, 34, 46, 0.13)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#0d151d",
      bgSubtle: "#121d28",
      bgSidebar: "#121d28",
      bgSurface: "#182634",
      bgElevated: "#1f3042",
      bgHover: "#25394d",
      bgActive: "#2c435b",
      bgGlass: "rgba(24, 38, 52, 0.84)",

      textPrimary: "#edf5fc",
      textSecondary: "#b2c6d9",
      textMuted: "#8ca4ba",
      textInverse: "#0d151d",

      borderSubtle: "rgba(237, 245, 252, 0.08)",
      borderDefault: "rgba(237, 245, 252, 0.14)",
      borderStrong: "rgba(237, 245, 252, 0.25)",

      accentPrimary: "#69b7ee",
      accentHover: "#81c4f2",
      accentSoft: "rgba(105, 183, 238, 0.16)",
      accentSoftHover: "rgba(105, 183, 238, 0.25)",
      accentSecondary: "#8fd0f7",
      accentContrast: "#0b141c",
      focusRing: "#69b7ee",

      statusSuccess: "#5ee09a",
      statusSuccessSoft: "rgba(94, 224, 154, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f98080",
      statusDangerSoft: "rgba(249, 128, 128, 0.14)",
      statusInfo: "#69b7ee",
      statusInfoSoft: "rgba(105, 183, 238, 0.16)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(105, 183, 238, 0.09), transparent 46%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.25)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.32)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.46)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.60)",
    },
  },
  {
    id: "peach-bloom",
    name: "Peach Bloom",
    description: "Warm cream canvas, soft peach surfaces, and muted coral accents.",
    recommendedAccents: ["#b54938", "#a85a26", "#9c445c", "#5d6e45"],
    light: {
      colorScheme: "light",
      bgCanvas: "#fcf6f1",
      bgSubtle: "#f6ebe2",
      bgSidebar: "#f6ebe2",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#eee0d4",
      bgActive: "#e6d4c4",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#2b1e1a",
      textSecondary: "#5c463f",
      textMuted: "#735a52",
      textInverse: "#ffffff",

      borderSubtle: "rgba(43, 30, 26, 0.09)",
      borderDefault: "rgba(43, 30, 26, 0.15)",
      borderStrong: "rgba(43, 30, 26, 0.25)",

      accentPrimary: "#b54938",
      accentHover: "#993c2d",
      accentSoft: "rgba(181, 73, 56, 0.12)",
      accentSoftHover: "rgba(181, 73, 56, 0.20)",
      accentSecondary: "#cc6c5c",
      accentContrast: "#ffffff",
      focusRing: "#b54938",

      statusSuccess: "#256d42",
      statusSuccessSoft: "rgba(37, 109, 66, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b32f2f",
      statusDangerSoft: "rgba(179, 47, 47, 0.11)",
      statusInfo: "#245d8f",
      statusInfoSoft: "rgba(36, 93, 143, 0.11)",

      highlightBg: "rgba(244, 185, 118, 0.36)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(181, 73, 56, 0.06), transparent 48%)",

      shadowXs: "0 1px 2px rgba(43, 30, 26, 0.04)",
      shadowSm: "0 2px 8px rgba(43, 30, 26, 0.05)",
      shadowMd: "0 10px 26px rgba(43, 30, 26, 0.08)",
      shadowLg: "0 18px 42px rgba(43, 30, 26, 0.12)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#171110",
      bgSubtle: "#1f1715",
      bgSidebar: "#1f1715",
      bgSurface: "#271e1b",
      bgElevated: "#302521",
      bgHover: "#392c27",
      bgActive: "#43342e",
      bgGlass: "rgba(39, 30, 27, 0.84)",

      textPrimary: "#fbf2ee",
      textSecondary: "#d1bbb2",
      textMuted: "#ad958b",
      textInverse: "#171110",

      borderSubtle: "rgba(251, 242, 238, 0.08)",
      borderDefault: "rgba(251, 242, 238, 0.14)",
      borderStrong: "rgba(251, 242, 238, 0.25)",

      accentPrimary: "#f0907a",
      accentHover: "#f4a492",
      accentSoft: "rgba(240, 144, 122, 0.16)",
      accentSoftHover: "rgba(240, 144, 122, 0.25)",
      accentSecondary: "#f6b29f",
      accentContrast: "#1a100d",
      focusRing: "#f0907a",

      statusSuccess: "#5ee094",
      statusSuccessSoft: "rgba(94, 224, 148, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f98080",
      statusDangerSoft: "rgba(249, 128, 128, 0.14)",
      statusInfo: "#72b7fc",
      statusInfoSoft: "rgba(114, 183, 252, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(240, 144, 122, 0.09), transparent 46%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.26)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.32)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.46)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.60)",
    },
  },
  {
    id: "midnight-blue",
    name: "Midnight Blue",
    description: "Deep navy canvas, muted steel-blue surfaces, and subtle teal accents.",
    recommendedAccents: ["#0f6f78", "#235a9f", "#4dc4c9", "#60a5fa"],
    light: {
      colorScheme: "light",
      bgCanvas: "#f3f6fa",
      bgSubtle: "#e6edf5",
      bgSidebar: "#e6edf5",
      bgSurface: "#ffffff",
      bgElevated: "#ffffff",
      bgHover: "#dbe4f0",
      bgActive: "#cfdbe9",
      bgGlass: "rgba(255, 255, 255, 0.88)",

      textPrimary: "#111d2e",
      textSecondary: "#3b4d66",
      textMuted: "#526680",
      textInverse: "#ffffff",

      borderSubtle: "rgba(17, 29, 46, 0.09)",
      borderDefault: "rgba(17, 29, 46, 0.15)",
      borderStrong: "rgba(17, 29, 46, 0.26)",

      accentPrimary: "#0f6f78",
      accentHover: "#0b5960",
      accentSoft: "rgba(15, 111, 120, 0.12)",
      accentSoftHover: "rgba(15, 111, 120, 0.20)",
      accentSecondary: "#2c8a93",
      accentContrast: "#ffffff",
      focusRing: "#0f6f78",

      statusSuccess: "#1e704c",
      statusSuccessSoft: "rgba(30, 112, 76, 0.12)",
      statusWarning: "#94540f",
      statusWarningSoft: "rgba(148, 84, 15, 0.12)",
      statusDanger: "#b33232",
      statusDangerSoft: "rgba(179, 50, 50, 0.11)",
      statusInfo: "#215a9e",
      statusInfoSoft: "rgba(33, 90, 158, 0.11)",

      highlightBg: "rgba(235, 198, 92, 0.34)",
      ambientGlow: "radial-gradient(circle at 18% 0%, rgba(15, 111, 120, 0.06), transparent 48%)",

      shadowXs: "0 1px 2px rgba(17, 29, 46, 0.04)",
      shadowSm: "0 2px 8px rgba(17, 29, 46, 0.06)",
      shadowMd: "0 10px 26px rgba(17, 29, 46, 0.09)",
      shadowLg: "0 18px 42px rgba(17, 29, 46, 0.13)",
    },
    dark: {
      colorScheme: "dark",
      bgCanvas: "#0b1322",
      bgSubtle: "#101b30",
      bgSidebar: "#101b30",
      bgSurface: "#15233d",
      bgElevated: "#1c2d4d",
      bgHover: "#22365b",
      bgActive: "#29406b",
      bgGlass: "rgba(21, 35, 61, 0.84)",

      textPrimary: "#edf3fc",
      textSecondary: "#b2c4de",
      textMuted: "#8ca2c2",
      textInverse: "#0b1322",

      borderSubtle: "rgba(237, 243, 252, 0.08)",
      borderDefault: "rgba(237, 243, 252, 0.14)",
      borderStrong: "rgba(237, 243, 252, 0.25)",

      accentPrimary: "#4dc4c9",
      accentHover: "#68d0d4",
      accentSoft: "rgba(77, 196, 201, 0.16)",
      accentSoftHover: "rgba(77, 196, 201, 0.25)",
      accentSecondary: "#74d4d8",
      accentContrast: "#08141c",
      focusRing: "#4dc4c9",

      statusSuccess: "#5ee09a",
      statusSuccessSoft: "rgba(94, 224, 154, 0.14)",
      statusWarning: "#fbbf24",
      statusWarningSoft: "rgba(251, 191, 36, 0.14)",
      statusDanger: "#f98080",
      statusDangerSoft: "rgba(249, 128, 128, 0.14)",
      statusInfo: "#69b7ee",
      statusInfoSoft: "rgba(105, 183, 238, 0.14)",

      highlightBg: "rgba(251, 191, 36, 0.22)",
      ambientGlow:
        "radial-gradient(circle at 18% 0%, rgba(77, 196, 201, 0.10), transparent 46%), radial-gradient(circle at 86% 0%, rgba(96, 165, 250, 0.08), transparent 42%)",

      shadowXs: "0 1px 2px rgba(0, 0, 0, 0.26)",
      shadowSm: "0 4px 14px rgba(0, 0, 0, 0.34)",
      shadowMd: "0 12px 32px rgba(0, 0, 0, 0.48)",
      shadowLg: "0 22px 54px rgba(0, 0, 0, 0.62)",
    },
  },
];

export const PALETTE_MAP: Record<PaletteId, PaletteDefinition> = Object.fromEntries(
  PALETTES.map((p) => [p.id, p])
) as Record<PaletteId, PaletteDefinition>;

export const DEFAULT_PALETTE_ID: PaletteId = "monochrome";
export const DEFAULT_APPEARANCE_MODE = "system" as const;

export function getPaletteById(id: string | undefined): PaletteDefinition {
  if (id && id in PALETTE_MAP) {
    return PALETTE_MAP[id as PaletteId];
  }
  return PALETTE_MAP[DEFAULT_PALETTE_ID];
}
