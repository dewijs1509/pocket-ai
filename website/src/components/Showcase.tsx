import {useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {Check, Info} from 'lucide-react';

import {PhoneFrame} from './PhoneFrame';
import {Reveal} from './Reveal';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface Slide {
  id: string;
  tab: string;
  index: string;
  kicker: string;
  title: string;
  copy: string;
  bullets: string[];
  boundary: string;
  image: string;
  alt: string;
  note: string;
}

const SLIDES: Slide[] = [
  {
    id: 'models',
    tab: 'Models',
    index: '01',
    kicker: 'LOCAL AI MODELS',
    title: 'Load what fits. Keep what you choose.',
    copy: 'Bring your own GGUF file or discover one on Hugging Face. POCKET checks the header and free space, shows size, quantisation and hardware fit, then lets you load it with one tap. Nothing is uploaded.',
    bullets: [
      'GGUF magic-header check and duplicate handling',
      'Size, quantisation and hardware-fit badges',
      'Local storage stays under your control',
    ],
    boundary:
      'This release uses CPU inference. Model downloads can be cancelled, not paused.',
    image: '/screenshots/models.webp',
    alt: 'POCKET AI Model Center showing an imported SmolLM2 GGUF model ready to load',
    note: 'GGUF import · local file',
  },
  {
    id: 'research',
    tab: 'Research',
    index: '02',
    kicker: 'RESEARCH STUDIO',
    title: 'Answers with receipts, not guesses.',
    copy: 'Fast mode answers from the best matching local fragments. Deep mode plans sub-questions, retrieves sources for each and writes one synthesis — with every source fragment preserved next to the result.',
    bullets: [
      'Real document excerpts shown as numbered sources',
      'Deep mode: plan → sub-questions → synthesis',
      'Clear “model knowledge” label without source coverage',
    ],
    boundary:
      'Research is document-grounded and offline. There is no web search.',
    image: '/screenshots/research.webp',
    alt: 'POCKET AI Research screen in deep mode with a source-grounded result from a local document',
    note: 'Deep research · 1 source',
  },
  {
    id: 'git',
    tab: 'Git',
    index: '03',
    kicker: 'GIT STUDIO',
    title: 'Real version control, fully offline.',
    copy: 'Turn any project into a local Git repository. Read a unified diff, stage a file, commit your work, branch from main and switch back — with a guard that stops you from losing uncommitted changes.',
    bullets: [
      'Init, status, diff, stage and commit',
      'Create branches and switch with dirty-tree protection',
      'Powered by isomorphic-git, stored inside your project',
    ],
    boundary:
      'Local only. There is no clone, fetch, pull, push, merge or rebase.',
    image: '/screenshots/git.webp',
    alt: 'POCKET AI Git Studio showing branch main, a clean working tree and a local commit history',
    note: 'Local Git · branch main',
  },
  {
    id: 'workflows',
    tab: 'Workflows',
    index: '04',
    kicker: 'WORKFLOW AUTOMATION',
    title: 'Conditions that decide. Steps that deliver.',
    copy: 'Build repeatable pipelines from inputs, documents, prompts, agents, research, transcription, conditions and save steps. A false condition stops the run or continues with the previous output — your choice.',
    bullets: [
      'Six ready-made workflows and a flexible step editor',
      'Six condition operators with stop-or-continue control',
      'Live step status and results saved to Document Center',
    ],
    boundary:
      'Sequential execution only. Keep the app active during long runs.',
    image: '/screenshots/workflow.webp',
    alt: 'POCKET AI Workflows result sheet showing all four steps completed and saved to Document Center',
    note: 'Workflow complete · 4 / 4',
  },
  {
    id: 'security',
    tab: 'Privacy',
    index: '05',
    kicker: 'PRIVACY & APP LOCK',
    title: 'A lock that respects you back.',
    copy: 'Set a 4–8 digit PIN and lock POCKET AI on launch or when it returns from the background. The PIN becomes a salted PBKDF2-SHA256 hash in the Android Keychain, and repeated guesses are throttled.',
    bullets: [
      'PBKDF2-SHA256, 60,000 iterations, random salt per PIN',
      'Cool-down after repeated wrong attempts',
      'Restore-safe: a missing Keychain hash disables the lock instead of trapping you',
    ],
    boundary:
      'The PIN gates the app; it is not full database encryption.',
    image: '/screenshots/lock.webp',
    alt: 'POCKET AI lock screen asking for the PIN to unlock local data',
    note: 'PIN lock · Keychain hash',
  },
];

export function Showcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const active = SLIDES[activeIndex];

  return (
    <section className="showcase section" id="tour">
      <div className="shell">
        <Reveal>
          <div className="section-head">
            <div>
              <span className="kicker">Product tour</span>
              <h2 className="section-title">
                Real screens.{' '}
                <span className="serif text-gradient">Real work.</span>
              </h2>
            </div>
            <p className="section-desc">
              Every image below comes from the Android app itself. Tap through
              the workspace and see what happens on a phone — including what
              the app deliberately does not do.
            </p>
          </div>
        </Reveal>

        <div className="showcase-grid">
          <div>
            <div className="showcase-tabs" role="tablist" aria-label="Product tour">
              {SLIDES.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  id={`tour-tab-${slide.id}`}
                  aria-selected={index === activeIndex}
                  aria-controls="tour-panel"
                  className={`showcase-tab${index === activeIndex ? ' is-active' : ''}`}
                  onClick={() => setActiveIndex(index)}>
                  <span className="font-mono text-[9px] opacity-55">
                    {slide.index}
                  </span>
                  {slide.tab}
                </button>
              ))}
            </div>

            <div
              id="tour-panel"
              role="tabpanel"
              aria-labelledby={`tour-tab-${active.id}`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.id}
                  initial={reduceMotion ? false : {opacity: 0, y: 14}}
                  animate={{opacity: 1, y: 0}}
                  exit={reduceMotion ? undefined : {opacity: 0, y: -10}}
                  transition={{duration: 0.34, ease: EASE}}>
                  <span className="kicker kicker-muted">{active.kicker}</span>
                  <h3 className="showcase-title">{active.title}</h3>
                  <p className="showcase-copy">{active.copy}</p>
                  <ul className="showcase-points">
                    {active.bullets.map(point => (
                      <li key={point}>
                        <Check size={14} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="showcase-boundary">
                    <Info size={14} />
                    <span>
                      <strong className="text-[var(--text)]">Good to know:</strong>{' '}
                      {active.boundary}
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="showcase-stage" data-index={active.index}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                className="showcase-phone"
                initial={
                  reduceMotion ? false : {opacity: 0, y: 22, scale: 0.96}
                }
                animate={{opacity: 1, y: 0, scale: 1}}
                exit={reduceMotion ? undefined : {opacity: 0, y: -14, scale: 0.97}}
                transition={{duration: 0.42, ease: EASE}}>
                <PhoneFrame src={active.image} alt={active.alt} />
              </motion.div>
            </AnimatePresence>
            <div className="showcase-note" key={`${active.id}-note`}>
              <span className="status-dot !h-[5px] !w-[5px]" />
              {active.note}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
