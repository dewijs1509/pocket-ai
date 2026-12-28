import React from 'react';

import Svg, {Path} from 'react-native-svg';

export type PocketIconName =
  | 'home'
  | 'chat'
  | 'models'
  | 'code'
  | 'agents'
  | 'voice'
  | 'files'
  | 'research'
  | 'workflows'
  | 'performance'
  | 'privacy'
  | 'settings'
  | 'more'
  | 'plus'
  | 'chevronRight'
  | 'chevronLeft'
  | 'chevronDown'
  | 'search'
  | 'download'
  | 'trash'
  | 'edit'
  | 'play'
  | 'stop'
  | 'check'
  | 'close'
  | 'send'
  | 'upload'
  | 'lock'
  | 'sparkles'
  | 'info'
  | 'refresh'
  | 'copy'
  | 'file'
  | 'folder'
  | 'clock'
  | 'alert'
  | 'arrowRight'
  | 'external'
  | 'wifi'
  | 'cpu'
  | 'hardDrive'
  | 'sun'
  | 'moon'
  | 'mic'
  | 'speaker'
  | 'globe'
  | 'grid'
  | 'terminal'
  | 'message'
  | 'eye'
  | 'zap'
  | 'shieldCheck'
  | 'brain'
  | 'git';

const ICONS: Record<PocketIconName, string[]> = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-6h5v6'],
  chat: ['M4 5h16v11H9l-5 4V5Z', 'M8 9h8', 'M8 12.5h5'],
  models: ['M12 3 4 7v10l8 4 8-4V7l-8-4Z', 'M4 7l8 4 8-4', 'M12 11v10'],
  code: ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13.5 5l-3 14'],
  agents: [
    'M7 8h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3Z',
    'M12 4v4',
    'M9 12.5v1.5',
    'M15 12.5v1.5',
    'M9 16.5h6',
  ],
  voice: [
    'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Z',
    'M5 11a7 7 0 0 0 14 0',
    'M12 18v3',
    'M8.5 21h7',
  ],
  files: [
    'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
  ],
  research: [
    'M5 4h13v16H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1Z',
    'M4 18a2 2 0 0 1 2-2h12',
    'M9 8h5',
    'M9 11.5h5',
  ],
  workflows: [
    'M8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M8 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M17 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M8 10v4',
    'M15 8H10.5A2.5 2.5 0 0 0 8 10.5',
    'M17 10v1.5A2.5 2.5 0 0 1 14.5 14H10',
  ],
  performance: ['M3 12h4l2.5-7 5 14 2.5-7h4'],
  privacy: [
    'M12 3 5 6v6c0 4.2 2.9 7.5 7 9 4.1-1.5 7-4.8 7-9V6l-7-3Z',
    'M9 12l2 2 4-4',
  ],
  settings: [
    'M4 7h5',
    'M13 7h7',
    'M10 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M4 17h7',
    'M15 17h5',
    'M13 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M4 12h10',
    'M18 12h2',
    'M16 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  ],
  more: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  plus: ['M12 5v14', 'M5 12h14'],
  chevronRight: ['M9 6l6 6-6 6'],
  chevronLeft: ['M15 6l-6 6 6 6'],
  chevronDown: ['M6 9l6 6 6-6'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', 'M20 20l-4-4'],
  download: ['M12 4v11', 'M7.5 11l4.5 4.5 4.5-4.5', 'M4.5 20h15'],
  trash: [
    'M4 7h16',
    'M9 7V4.5h6V7',
    'M6.5 7l.8 12.5h9.4L17.5 7',
    'M10 11v5',
    'M14 11v5',
  ],
  edit: ['M4 20h4l11-11-4-4L4 16v4Z', 'M13.5 6.5l4 4'],
  play: ['M8 5l11 7-11 7V5Z'],
  stop: ['M6 6h12v12H6z'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  send: ['M12 19V5', 'M6 11l6-6 6 6'],
  upload: ['M12 16V5', 'M7.5 9.5 12 5l4.5 4.5', 'M4.5 20h15'],
  lock: ['M6 10h12v10H6z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v2.5'],
  sparkles: [
    'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z',
    'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z',
  ],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 11v5', 'M12 8v.5'],
  refresh: [
    'M20 7v5h-5',
    'M4 17v-5h5',
    'M6.3 8.3A7 7 0 0 1 18.8 7L20 12',
    'M4 12l1.2 5A7 7 0 0 0 17.7 15.7',
  ],
  copy: ['M9 9h10v11H9z', 'M5 15H4V4h11v1'],
  file: ['M7 3h7l4 4v14H7z', 'M14 3v4h4'],
  folder: [
    'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
  ],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7v5l3.5 2'],
  alert: ['M12 4 3 20h18L12 4Z', 'M12 10v4.5', 'M12 17.2v.3'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  external: [
    'M14 5h5v5',
    'M19 5l-8 8',
    'M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4',
  ],
  wifi: [
    'M3 9a14 14 0 0 1 18 0',
    'M6.5 12.5a9 9 0 0 1 11 0',
    'M10 16a4 4 0 0 1 4 0',
    'M12 19.5v.2',
  ],
  cpu: [
    'M7 7h10v10H7z',
    'M10 10h4v4h-4z',
    'M9 3v4',
    'M15 3v4',
    'M9 17v4',
    'M15 17v4',
    'M3 9h4',
    'M3 15h4',
    'M17 9h4',
    'M17 15h4',
  ],
  hardDrive: ['M4 6h16v12H4z', 'M7 15h.2', 'M11 15h6', 'M4 11h16'],
  sun: [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    'M12 2v2.5',
    'M12 19.5V22',
    'M2 12h2.5',
    'M19.5 12H22',
    'M4.9 4.9l1.8 1.8',
    'M17.3 17.3l1.8 1.8',
    'M19.1 4.9l-1.8 1.8',
    'M6.7 17.3l-1.8 1.8',
  ],
  moon: ['M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z'],
  mic: [
    'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Z',
    'M5 11a7 7 0 0 0 14 0',
    'M12 18v3',
    'M8.5 21h7',
  ],
  speaker: [
    'M4 9.5h4l5-4v13l-5-4H4z',
    'M16 9a4 4 0 0 1 0 6',
    'M18.5 6.5a7.5 7.5 0 0 1 0 11',
  ],
  globe: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    'M3 12h18',
    'M12 3c3 3.2 3 14.8 0 18',
    'M12 3c-3 3.2-3 14.8 0 18',
  ],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  terminal: ['M4 5h16v14H4z', 'M8 9l3 3-3 3', 'M13 15h4'],
  message: ['M4 5h16v11H9l-5 4V5Z'],
  eye: [
    'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z',
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  ],
  zap: ['M13 2 4 14h7l-1 8 10-13h-7l0-7Z'],
  shieldCheck: [
    'M12 3 5 6v6c0 4.2 2.9 7.5 7 9 4.1-1.5 7-4.8 7-9V6l-7-3Z',
    'M9 12l2 2 4-4',
  ],
  brain: [
    'M9.5 4A3.5 3.5 0 0 0 6 7.5 3 3 0 0 0 4.5 13a3 3 0 0 0 2 4.5A3.5 3.5 0 0 0 12 20V4.8A2 2 0 0 0 9.5 4Z',
    'M14.5 4A3.5 3.5 0 0 1 18 7.5 3 3 0 0 1 19.5 13a3 3 0 0 1-2 4.5A3.5 3.5 0 0 1 12 20',
  ],
  git: [
    'M6 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M6 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M18 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M6 9v6',
    'M18 9v1.5a3 3 0 0 1-3 3H9a3 3 0 0 0-3 3',
  ],
};

interface Props {
  name: PocketIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
}

export const PocketIcon: React.FC<Props> = ({
  name,
  size = 22,
  color = '#F6F5FB',
  strokeWidth = 1.8,
  fill = 'none',
}) => {
  const paths = ICONS[name] ?? ICONS.info;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
      {paths.map((d, index) => (
        <Path
          key={`${name}-${index}`}
          d={d}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={fill}
        />
      ))}
    </Svg>
  );
};
