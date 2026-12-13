import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CircleCheck,
  LayoutGrid,
  ListMusic,
  NotebookPen,
  Pause,
  Play,
  Search,
  Settings2,
  Shuffle,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  AudioLines,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { useRemainingMs } from '@/lib/clock';
import { dayKey, formatMMSS, musicIndex, MUSIC_TRACKS } from '@/lib/pomodoro';
import { MusicConsolePopup } from './MusicDeck';
import { CompanionDrawer } from './CompanionDrawer';
import { OverviewSurface } from './surfaces/OverviewSurface';
import { TasksSurface } from './surfaces/TasksSurface';
import { CalendarSurface } from './surfaces/CalendarSurface';
import { PomodoroSurface } from './surfaces/PomodoroSurface';
import { MemoSurface } from './surfaces/MemoSurface';

const tabs = [
  ['overview', LayoutGrid, 'Today', '今天'],
  ['tasks', CircleCheck, 'Tasks', '任务'],
  ['calendar', CalendarDays, 'Calendar', '日历'],
  ['pomodoro', Timer, 'Focus', '专注'],
  ['memo', NotebookPen, 'Notes', '手记'],
] as const;

function FocusTabClock() {
  const { data } = useWorkbench();
  const remainingMs = useRemainingMs(data.pomo);
  return <span className="clock-chip"> · {formatMMSS(remainingMs)}</span>;
}

export function AtelierLayout() {
  const w = useWorkbench();
  const { data, surface, setSurface, setAiOpen, aiOpen } = w;
  const zh = data.settings.lang === 'zh';
  const [day, setDay] = useState(dayKey());
  const active = data.pomo.status !== 'idle';
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !w.settingsOpen && !w.cmdOpen && !w.zenOpen) setAiOpen(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [w.settingsOpen, w.cmdOpen, w.zenOpen, setAiOpen]);

  return (
    <div className="desk" data-home={surface === 'overview'}>
      <header className="mast">
        <div className="frame">
          <button className="wordmark" onClick={() => setSurface('overview')}>
            <svg viewBox="0 0 44 44" width="39" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M22 3A19 19 0 1 0 41 22M24 6A16 16 0 1 0 38 24" strokeWidth="1.4" />
              <path d="M9 26Q16 14 24 25T39 26M12 30Q18 22 24 30T34 32" strokeWidth="1.6" />
              <path d="M32 1Q32 10 41 11Q32 12 32 21Q31 12 23 11Q31 10 32 1" fill="currentColor" />
              <circle cx="17" cy="14" r="1" fill="currentColor" />
            </svg>
            Atelier
          </button>
          <nav aria-label={zh ? '工作台' : 'Workspace'}>
            {tabs.map(([id, Icon, en, cn]) => (
              <button
                key={id}
                aria-current={surface === id ? 'page' : undefined}
                onClick={() => {
                  if (id === 'calendar') setDay(dayKey());
                  setSurface(id);
                }}
              >
                <Icon size={17} />
                {zh ? cn : en}
                {id === 'pomodoro' && active && <FocusTabClock />}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button
              className="ico"
              title={zh ? '命令菜单 (Ctrl K)' : 'Commands (Ctrl K)'}
              onClick={() => w.setCmdOpen(true)}
            >
              <Search />
            </button>
            <button className="ico" title={zh ? '设置' : 'Settings'} onClick={() => w.setSettingsOpen(true)}>
              <Settings2 />
            </button>
            <span />
            <button
              className="portrait"
              aria-expanded={aiOpen}
              title={zh ? '与伙伴聊天' : 'Chat with companion'}
              onClick={() => setAiOpen(true)}
            >
              <img
                alt=""
                src={'/assets/portraits/' + data.settings.companion + '/' + w.expression + '.jpg'}
              />
            </button>
          </div>
        </div>
      </header>
      <main key={surface} data-surface={surface} className={surface === 'overview' ? 'dashboard' : 'detail'}>
        {surface === 'overview' && (
          <OverviewSurface
            openCalendar={(d) => {
              setDay(d);
              setSurface('calendar');
            }}
          />
        )}
        {surface === 'tasks' && <TasksSurface />}
        {surface === 'calendar' && <CalendarSurface initialDay={day} />}
        {surface === 'pomodoro' && <PomodoroSurface />}
        {surface === 'memo' && <MemoSurface />}
      </main>
      <Player />
      <div className="chat">
        <CompanionDrawer />
      </div>
    </div>
  );
}

function time(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}
function Player() {
  const w = useWorkbench();
  const { music, lang } = w.data.settings;
  const zh = lang === 'zh';
  const tr = MUSIC_TRACKS[musicIndex(music.trackIndex)];
  const [popup, setPopup] = useState<'tracks' | 'ambience' | null>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const mixer = useRef<HTMLButtonElement>(null);
  const audible = useRef(55);
  const seconds = w.musicDuration || tr.secs;
  const tide = [
    'bathyal-tide',
    'moonlit-swell',
    'indigo-observatory',
    'pelagic-drift',
    'twin-star-lullaby',
    'blue-hour-ferry',
    'sea-glass',
    'sounding-line',
    'where-whales-sleep',
  ].includes(tr.id);
  return (
    <footer className="player">
      <div className="frame">
        <button
          className="track"
          ref={anchor}
          onClick={() => setPopup(popup === 'tracks' ? null : 'tracks')}
          title={zh ? '播放列表' : 'Playlist'}
        >
          <img alt="" src={tide ? '/assets/scenes/whale/bedroom.jpg' : '/assets/scenes/claude/library.jpg'} />
          <span>
            <b>{zh ? tr.zh : tr.title}</b>
            <small>{zh ? '书斋电台' : 'Atelier Radio'}</small>
          </span>
          {w.musicPlaying && (
            <i>
              {w.musicLevels.slice(0, 5).map((v, i) => (
                <em key={i} style={{ height: 3 + v * 18 }} />
              ))}
            </i>
          )}
        </button>
        <div className="transport">
          <button
            className="ico extra"
            aria-pressed={music.shuffle}
            title={zh ? '随机播放' : 'Shuffle'}
            onClick={() => w.musicSetShuffle(!music.shuffle)}
          >
            <Shuffle />
          </button>
          <button className="ico" title={zh ? '上一首' : 'Previous track'} onClick={() => w.musicStep(-1)}>
            <SkipBack fill="currentColor" />
          </button>
          <button
            className="soundPlay"
            title={w.musicPlaying ? (zh ? '暂停音乐' : 'Pause music') : zh ? '播放音乐' : 'Play music'}
            onClick={w.musicToggle}
          >
            {w.musicPlaying ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
          </button>
          <button className="ico" title={zh ? '下一首' : 'Next track'} onClick={() => w.musicStep(1)}>
            <SkipForward fill="currentColor" />
          </button>
          <button className="ico extra" title={zh ? '曲目' : 'Tracks'} onClick={() => setPopup('tracks')}>
            <ListMusic />
          </button>
        </div>
        <label className="seek">
          {time(w.musicTime)}
          <input
            type="range"
            aria-label={zh ? '进度' : 'Seek'}
            min="0"
            step=".1"
            max={seconds}
            value={Math.min(w.musicTime, seconds)}
            style={{ backgroundSize: (100 * w.musicTime) / seconds + '% 100%' }}
            onChange={(e) => w.musicSeek(+e.target.value)}
          />
          {time(seconds)}
        </label>
        <div className="mix">
          <button
            className="ico volume"
            title={zh ? '静音切换' : 'Toggle mute'}
            onClick={() => {
              if (music.volume) audible.current = music.volume;
              w.musicSetVolume(music.volume ? 0 : audible.current);
            }}
          >
            {music.volume ? <Volume2 /> : <VolumeX />}
          </button>
          <input
            className="volume"
            type="range"
            aria-label={zh ? '音量' : 'Volume'}
            min="0"
            max="100"
            value={music.volume}
            style={{ backgroundSize: music.volume + '% 100%' }}
            onChange={(e) => w.musicSetVolume(+e.target.value)}
          />
          <button
            ref={mixer}
            className="ambient"
            title={zh ? '环境音' : 'Soundscapes'}
            aria-pressed={w.ambientActiveCount > 0}
            onClick={() => setPopup(popup === 'ambience' ? null : 'ambience')}
          >
            <AudioLines size={17} />
            <span>{zh ? '环境音' : 'Soundscapes'}</span>
            {w.ambientActiveCount || null}
          </button>
        </div>
      </div>
      <MusicConsolePopup
        open={!!popup}
        onClose={() => setPopup(null)}
        anchorRef={popup === 'ambience' ? mixer : anchor}
        initialTab={popup ?? 'tracks'}
      />
    </footer>
  );
}
