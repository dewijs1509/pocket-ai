import type {ReactNode} from 'react';
import {
  Bot,
  Check,
  FileText,
  GitBranch,
  LockKeyhole,
  Sparkles,
} from 'lucide-react';

import type {FeatureId} from '../data/features';

function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mini-panel ${className}`}>{children}</div>;
}

const WAVE_HEIGHTS = [
  12, 22, 34, 24, 46, 30, 18, 40, 56, 38, 26, 44, 34, 20, 30, 46, 28, 16, 24,
  38, 22, 14, 20, 28,
];

export function FeatureVisual({id}: {id: FeatureId}) {
  if (id === 'chat') {
    return (
      <Panel className="grid gap-2.5 p-3">
        <div className="mini-bubble mini-bubble-user">
          Summarise the attached notes in five clear points.
        </div>
        <div className="mini-bubble">
          <div className="mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-white/40">
            <span className="status-dot !h-[5px] !w-[5px]" />
            Local model · streaming
          </div>
          Here are the five key takeaways:
          <br />
          <span className="text-white/85">1.</span> Decisions stay on your device.
          <br />
          <span className="text-white/85">2.</span> Every claim keeps its source.
          <span className="chat-caret" />
        </div>
        <div className="mini-code">
          <span className="k">const</span> privacy ={' '}
          <span className="s">'by default'</span>;
          <br />
          <span className="k">await</span> model.<span className="text-sky-300">complete</span>(prompt);
        </div>
      </Panel>
    );
  }

  if (id === 'models') {
    return (
      <div className="grid gap-2">
        <div className="model-tile">
          <div className="model-tile-icon">
            <Sparkles size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <strong className="truncate">
              SmolLM2-135M-Instruct-Q4_K_M.gguf
            </strong>
            <span>100.6 MB · Q4_K_M · local file</span>
          </div>
          <Check size={15} className="text-[var(--mint)]" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <span className="pill pill-mint">Good fit</span>
          <span className="pill pill-violet">Imported</span>
          <span className="pill">Header verified</span>
        </div>
        <div className="mt-1 flex items-center gap-2 px-1">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-[#8b5cf6] to-[#38bdf8]" />
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Ready
          </span>
        </div>
      </div>
    );
  }

  if (id === 'agents') {
    return (
      <Panel className="grid gap-1.5 p-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="pill pill-violet">
            <Bot size={10} />
            Research agent
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Run · local
          </span>
        </div>
        {[
          ['01', 'Search local documents', '2 hits'],
          ['02', 'Read matching fragments', 'sources kept'],
          ['03', 'Draft answer with citations', 'approval ready'],
        ].map(([num, label, tag]) => (
          <div className="agent-step" key={num}>
            <span className="agent-step-index">{num}</span>
            <span className="flex-1">{label}</span>
            <span className="font-mono text-[8.5px] uppercase tracking-[0.04em] text-[var(--muted)]">
              {tag}
            </span>
          </div>
        ))}
      </Panel>
    );
  }

  if (id === 'research') {
    return (
      <Panel className="grid gap-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-white/85">
            Where does the moon orbit?
          </span>
          <span className="pill pill-sky">Deep</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="pill pill-violet">Plan · 2 sub-questions</span>
          <span className="pill pill-mint">Sources · local</span>
        </div>
        <div className="grid gap-1.5">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.07em] text-[var(--violet-soft)]">
              <FileText size={10} />
              [1] notes.txt · fragment 1
            </div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--text-2)]">
              “The moon orbits Earth; Earth orbits the sun…”
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[rgba(52,211,153,0.18)] bg-[rgba(52,211,153,0.06)] px-2.5 py-2 text-[10px] text-[#a7f3d0]">
            <Check size={12} />
            Synthesis saved with every source attached
          </div>
        </div>
      </Panel>
    );
  }

  if (id === 'voice') {
    return (
      <Panel className="grid gap-2.5 p-3">
        <div className="flex items-center justify-between px-1">
          <span className="pill pill-violet">
            <span className="status-dot !h-[5px] !w-[5px]" />
            Recording · 00:14
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted)]">
            16 kHz
          </span>
        </div>
        <div className="wave-row" aria-hidden="true">
          {WAVE_HEIGHTS.map((height, index) => (
            <i
              key={index}
              style={{height, animationDelay: `${(index % 9) * 0.08}s`}}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <span className="pill">Record</span>
          <span className="pill pill-sky">Whisper · local</span>
          <span className="pill pill-mint">TTS</span>
        </div>
      </Panel>
    );
  }

  if (id === 'documents') {
    return (
      <Panel className="grid gap-2 p-3">
        {[
          ['notes.md', 'Markdown · 1,812 chars · 3 chunks'],
          ['brief.pdf', 'PDF · best-effort text extraction'],
          ['findings.json', 'JSON · indexed locally'],
        ].map(([name, meta]) => (
          <div
            className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2"
            key={name}>
            <div className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-[rgba(139,92,246,0.16)] text-[var(--violet-soft)]">
              <FileText size={13} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11.5px] font-medium text-white/85">
                {name}
              </div>
              <div className="truncate font-mono text-[8.5px] uppercase tracking-[0.04em] text-[var(--muted)]">
                {meta}
              </div>
            </div>
            <Check size={13} className="text-[var(--mint)]" />
          </div>
        ))}
      </Panel>
    );
  }

  if (id === 'git') {
    return (
      <Panel>
        <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
          <span className="pill pill-violet">
            <GitBranch size={10} />
            main
          </span>
          <span className="pill pill-mint">Clean</span>
        </div>
        <div className="py-2 font-mono text-[9px] leading-relaxed">
          <div className="diff-line diff-del">
            <span className="sign">−</span>
            <span>theme = light</span>
          </div>
          <div className="diff-line diff-add">
            <span className="sign">+</span>
            <span>theme = obsidian</span>
          </div>
          <div className="diff-line diff-add">
            <span className="sign">+</span>
            <span>accent = violet</span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] px-3 py-2">
          <span className="text-[10px] text-[var(--muted)]">
            2 files staged
          </span>
          <span className="pill pill-violet">Commit · local</span>
        </div>
      </Panel>
    );
  }

  if (id === 'workflows') {
    return (
      <Panel className="grid gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flow-node is-done">
            <Check size={10} /> Document
          </span>
          <span className="text-[var(--faint)]">→</span>
          <span className="flow-node is-done">
            <Check size={10} /> Condition
          </span>
          <span className="text-[var(--faint)]">→</span>
          <span className="flow-node is-done">
            <Check size={10} /> Summarise
          </span>
          <span className="text-[var(--faint)]">→</span>
          <span className="flow-node is-done">
            <Check size={10} /> Save
          </span>
        </div>
        <div className="rounded-xl border border-[rgba(52,211,153,0.18)] bg-[rgba(52,211,153,0.06)] px-2.5 py-2 text-[10px] leading-relaxed text-[#a7f3d0]">
          Condition “contains keyword”: true. All 4 steps completed; result
          saved to Document Center.
        </div>
      </Panel>
    );
  }

  // privacy
  return (
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="privacy-ring" aria-hidden="true">
        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-[#ddd6fe]">
          <LockKeyhole size={24} strokeWidth={1.7} />
        </div>
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="pill pill-mint">PIN locked</span>
          <span className="pill pill-violet">PBKDF2 · 60k</span>
          <span className="pill">No cloud backup</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-[var(--text-2)]">
          <span>●</span>
          <span>●</span>
          <span>●</span>
          <span>●</span>
          <span className="ml-1 tracking-normal text-[var(--muted)]">
            App lock enabled
          </span>
        </div>
        <p className="text-[11.5px] leading-relaxed text-[var(--muted)]">
          Five wrong attempts trigger a cool-down. If the Keychain entry is
          missing after a restore, the lock disables itself instead of trapping
          you outside your data.
        </p>
      </div>
    </div>
  );
}
