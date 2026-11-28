import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Send, Trash2 } from 'lucide-react';
import type { ChatMessage, UserProfile } from '../types';
import { MarkdownBlock } from './MarkdownBlock';

interface AdvisorChatProps {
  profile: UserProfile;
  messages: ChatMessage[];
  sending: boolean;
  chatError: string | null;
  isAuthenticated: boolean;
  onSendMessage: (message: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function AdvisorChat({
  profile,
  messages,
  sending,
  chatError,
  isAuthenticated,
  onSendMessage,
  onClearHistory,
}: AdvisorChatProps) {
  const [input, setInput] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const cityLabel = profile.locationName?.trim() || 'my city';

  const starterPrompts = [
    `What time window is safest to ventilate our home in ${cityLabel} during winter smog?`,
    `Suggest nearby public libraries, transit hubs, or greenways in ${cityLabel} for low-emission errands.`,
    `How can a ${profile.householdSize}-person household with ${profile.sensitivities.replace('_', ' ')} reduce indoor PM2.5 tonight?`,
    `What is the direct emission difference between carpooling vs transit for a 10 km winter commute?`,
  ];

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden h-[680px]">
      {/* Chat Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-white shrink-0">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            BreatheWise Clean-Air Advisor
          </h1>
          <p className="text-xs text-slate-500">
            Multi-turn assistant grounded with your location ({cityLabel}) and Google Maps places
            {!isAuthenticated ? ' · Sign in with Google to persist chat history' : ''}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Thread
          </button>
        )}
      </div>

      {/* Scrollable Thread */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 bg-slate-50">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-2xl space-y-6 py-6">
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-slate-900">
                Ask about winter smog timing, indoor air filtration, or local clean-air spots
              </h2>
              <p className="text-sm text-slate-600">
                Your conversation remembers your household profile ({profile.householdSize} people,{' '}
                {profile.homeHeating.replace('_', ' ')} heating, {profile.commuteMode.replace('_', ' ')}{' '}
                commute) across follow-up questions.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  disabled={sending}
                  className="rounded-lg border border-slate-200 bg-white p-4 text-left text-xs leading-relaxed text-slate-700 hover:border-teal-700 hover:text-slate-900 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl px-5 py-4 ${
                  msg.role === 'user'
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-800'
                }`}
              >
                <p
                  className={`mb-1.5 text-xs font-medium ${
                    msg.role === 'user' ? 'text-teal-100' : 'text-slate-500'
                  }`}
                >
                  {msg.role === 'user' ? 'You' : 'BreatheWise Advisor'}
                </p>

                {msg.role === 'user' ? (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownBlock content={msg.content} />

                    {msg.groundingLinks && msg.groundingLinks.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                        <p className="text-xs font-semibold text-slate-500">
                          Maps Grounding Sources
                        </p>
                        <ul className="space-y-1">
                          {msg.groundingLinks.map((link) =>
                            isSafeHttpUrl(link.uri) ? (
                              <li key={link.uri}>
                                <a
                                  href={link.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2"
                                >
                                  <span>{link.title}</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              </li>
                            ) : null
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-500">
              Thinking through local air conditions and impact...
            </div>
          </div>
        )}

        {chatError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            {chatError}
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-white px-6 py-4 shrink-0"
      >
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a follow-up about smog routines, HEPA filters, or clean-air places nearby..."
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Send</span>
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
