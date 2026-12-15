import { BookOpen, Snowflake, Telescope, Waves, type LucideIcon } from 'lucide-react';
import type { CompanionId, Palette, SanctuaryScene, Theme, WorkbenchSettings } from '@/types';
import type { I18nKey } from './i18n';

export type PrimaryScene = Exclude<SanctuaryScene, 'claude-reading'>;
export type SkyScene = Extract<PrimaryScene, 'cloud-atlas' | 'first-snow'>;
export const skyScenes: readonly SkyScene[] = ['cloud-atlas', 'first-snow'];
export const skyFrames = {
  'cloud-atlas': ['atlas/rest.webp', 'atlas/read.webp', 'atlas/stars.webp'],
  'first-snow': ['snow/lotus.webp', 'snow/peaks.webp', 'snow/pool.webp'],
} as const;

interface Room {
  scene: PrimaryScene;
  palette: Palette;
  name: I18nKey;
  Icon: LucideIcon;
  art: string;
  chat?: CompanionId;
  themes: Record<Theme, I18nKey>;
  colors: Record<Theme, string[]>;
}

// A resident can have local reactions without taking over the user's chat assistant.
export const rooms: Record<Palette, Room> = {
  claude: {
    scene: 'claude-desk',
    palette: 'claude',
    chat: 'claude',
    name: 'sceneClaudeDesk',
    Icon: BookOpen,
    art: 'claude/library.jpg',
    themes: { dark: 'themeDark', light: 'themeLight' },
    colors: { dark: ['#111013', '#e5aa3b', '#ce6841'], light: ['#faf8f4', '#91560d', '#a94830'] },
  },
  whale: {
    scene: 'whale-bedroom',
    palette: 'whale',
    chat: 'deepseek',
    name: 'sceneWhaleBedroom',
    Icon: Waves,
    art: 'whale/bedroom.jpg',
    themes: { dark: 'themeWhaleDark', light: 'themeWhaleLight' },
    colors: { dark: ['#050b13', '#54c8ec', '#f0a04b'], light: ['#ebf1f6', '#086588', '#9d4f06'] },
  },
  atlas: {
    scene: 'cloud-atlas',
    palette: 'atlas',
    name: 'sceneCloudAtlas',
    Icon: Telescope,
    art: skyFrames['cloud-atlas'][0],
    themes: { dark: 'themeAtlasDark', light: 'themeAtlasLight' },
    colors: { dark: ['#19162c', '#d6baff', '#ffbc91'], light: ['#f8f5ff', '#7046a0', '#a34e2a'] },
  },
  snow: {
    scene: 'first-snow',
    palette: 'snow',
    name: 'sceneFirstSnow',
    Icon: Snowflake,
    art: skyFrames['first-snow'][0],
    themes: { dark: 'themeSnowDark', light: 'themeSnowLight' },
    colors: { dark: ['#0d2429', '#9cebd7', '#ffdb9a'], light: ['#eff8f5', '#12675f', '#915609'] },
  },
};
export const primaryRooms = Object.values(rooms);

export function roomFor(scene: SanctuaryScene) {
  return primaryRooms.find((room) => room.scene === scene) ?? rooms.claude;
}

export function resolveScene(current: SanctuaryScene, patch: Partial<WorkbenchSettings>): SanctuaryScene {
  if (patch.sanctuaryScene) return patch.sanctuaryScene;
  if (patch.palette && patch.palette !== roomFor(current).palette) return rooms[patch.palette].scene;
  return current;
}
