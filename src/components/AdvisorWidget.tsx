import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import { ADVISOR_QUESTION_MAX_LENGTH } from '../constants';
import { useAdvisorStream } from '../hooks/useAdvisorStream';
import type { AirQualityPayload, HouseholdProfile } from '../types';

interface AdvisorWidgetProps {
  airQuality: AirQualityPayload | null;
  profile: HouseholdProfile;
}

const QUICK_PROMPTS: Array<{ label: string; question: string }> = [
  { label: 'Best walk time?', question: 'When is it safest to step outdoors today?' },
  { label: 'Cooking vents?', question: 'How should we ventilate while cooking today?' },
  { label: 'Need N95?', question: 'Do we need N95 masks outdoors right now?' },
];

const PANEL_ID = 'vayumitra-advisor-panel';

function VayuMitraEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9c2.5-2.5 5.5-2.5 8 0s5.5 2.5 8 0" />
      <path d="M4 14.5c2.5-2.5 5.5-2.5 8 0s5.5 2.5 8 0" />
      <path d="M12 4.5c1.8 1.5 2.5 3.3 2 5.2" />
    </svg>
  );
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AdvisorWidget({ airQuality, profile }: AdvisorWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const { messages, streaming, ask, cancel } = useAdvisorStream(airQuality, profile);
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') closePanel();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open]);

  /** Closes the drawer and returns focus to the launcher so keyboard users are not lost. */
  function closePanel() {
    cancel();
    setOpen(false);
    toggleRef.current?.focus();
  }

  function askQuestion(question: string) {
    setInput('');
    void ask(question);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (input.trim()) askQuestion(input);
  }

  return (
    <>
      {open && (
        <section
          id={PANEL_ID}
          role="dialog"
          aria-modal="false"
          aria-label="VayuMitra AI Advisor"
          className="fixed bottom-20 right-4 sm:right-5 z-40 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[70vh] bg-white border border-slate-200 rounded-2xl shadow-xl flex flex-col overflow-hidden"
        >
          {/* Compact Drawer Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">
                <VayuMitraEmblem className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900 leading-tight">
                  AI Advisor
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  {airQuality
                    ? `${airQuality.city.name} · NAQI ${airQuality.assessment.naqi}`
                    : 'Loading city data'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closePanel}
              aria-label="Close AI Advisor"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Conversation Feed */}
          <div
            ref={feedRef}
            role="log"
            aria-live="polite"
            aria-busy={streaming}
            aria-label="Advisor conversation"
            className="flex-1 min-h-[210px] overflow-y-auto p-4 space-y-3 bg-slate-50/60"
          >
            {messages.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  Ask anything about masks, walks, or indoor air.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={streaming || !airQuality}
                      onClick={() => askQuestion(item.question)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-teal-50 hover:text-teal-900 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  } space-y-1`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-teal-700 text-white'
                        : msg.blocked
                          ? 'bg-red-50 text-red-900 border border-red-200'
                          : 'bg-white text-slate-800 border border-slate-200'
                    }`}
                  >
                    <span className="sr-only">
                      {msg.role === 'user' ? 'You' : 'Advisor'} at {msg.timestamp}:{' '}
                    </span>
                    {msg.content
                      ? msg.role === 'assistant' && !msg.blocked
                        ? renderFormattedText(msg.content)
                        : msg.content
                      : streaming
                        ? 'Thinking...'
                        : ''}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-100 bg-white flex items-center gap-2"
          >
            <label htmlFor="advisor-input" className="sr-only">
              Ask AI Advisor
            </label>
            <input
              ref={inputRef}
              id="advisor-input"
              type="text"
              maxLength={ADVISOR_QUESTION_MAX_LENGTH}
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={streaming || !airQuality}
              placeholder="Ask about air quality or indoor steps..."
              className="flex-1 h-9 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={streaming || !airQuality || !input.trim()}
              aria-label="Send question"
              className="w-9 h-9 inline-flex items-center justify-center text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Small Floating Bottom-Right AI Advisor Logo */}
      <button
        ref={toggleRef}
        type="button"
        onClick={() => (open ? closePanel() : setOpen(true))}
        aria-label={open ? 'Close AI Advisor' : 'Open AI Advisor'}
        aria-expanded={open}
        aria-controls={open ? PANEL_ID : undefined}
        title="AI Advisor"
        className="fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-teal-700 hover:bg-teal-800 text-white shadow-lg ring-1 ring-teal-900/10 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
      >
        {open ? (
          <X className="w-5 h-5" aria-hidden="true" />
        ) : (
          <VayuMitraEmblem className="w-6 h-6" />
        )}
      </button>
    </>
  );
}
