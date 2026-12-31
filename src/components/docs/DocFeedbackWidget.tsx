import { useEffect, useState } from 'react';
import { LogIn, MessageSquareWarning, Send, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { docsClient } from '../../lib/docsApi';
import type { DocFeedback, DocPost } from '../../types/docs';

const MAX_SUGGESTION_LEN = 1000;

interface DocFeedbackWidgetProps {
  post: DocPost;
  counts: DocFeedback;
  userVote: boolean | undefined;
  isAuthenticated: boolean;
  onVoted: (postId: string, helpful: boolean, feedback: DocFeedback) => void;
  onRequireSignIn: () => void;
  onNotify: (msg: string) => void;
}

export function DocFeedbackWidget({
  post,
  counts,
  userVote,
  isAuthenticated,
  onVoted,
  onRequireSignIn,
  onNotify,
}: DocFeedbackWidgetProps) {
  const [voting, setVoting] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showDislikeBox, setShowDislikeBox] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedWithNote, setSubmittedWithNote] = useState(false);

  // Reset inline drawers when switching articles
  useEffect(() => {
    setShowAuthPrompt(false);
    setShowDislikeBox(false);
    setSuggestion('');
    setFormError(null);
    setSubmittedWithNote(false);
  }, [post.id]);

  const submitVote = async (helpful: boolean, noteText?: string) => {
    if (!isAuthenticated) {
      setShowAuthPrompt(true);
      setShowDislikeBox(false);
      return;
    }
    if (voting || userVote !== undefined) return;
    const trimmed = (noteText ?? '').trim();
    if (!helpful && trimmed.length > 0 && trimmed.length < 3) {
      setFormError('Please write at least 3 characters or choose "Dislike without note".');
      return;
    }
    setFormError(null);
    setVoting(true);
    const res = await docsClient.submitFeedback(post.id, helpful, {
      suggestion: trimmed || undefined,
      post,
    });
    setVoting(false);
    if (res.ok && res.data?.feedback) {
      onVoted(post.id, helpful, res.data.feedback);
      setShowDislikeBox(false);
      setShowAuthPrompt(false);
      setSuggestion('');
      if (res.data.suggestionSaved) {
        setSubmittedWithNote(true);
        onNotify('Thanks — your feedback and suggestion were sent to the team.');
      } else {
        onNotify(res.data.alreadyVoted ? 'You already voted on this article.' : 'Thanks for your feedback!');
      }
    } else if (res.error) {
      setFormError(res.error);
      onNotify(res.error);
    }
  };

  const handleLikeClick = () => {
    if (!isAuthenticated) {
      setShowAuthPrompt(true);
      setShowDislikeBox(false);
      return;
    }
    setShowDislikeBox(false);
    void submitVote(true);
  };

  const handleDislikeClick = () => {
    if (!isAuthenticated) {
      setShowAuthPrompt(true);
      setShowDislikeBox(false);
      return;
    }
    if (userVote !== undefined) return;
    setShowAuthPrompt(false);
    setFormError(null);
    setShowDislikeBox((open) => !open);
  };

  const remaining = MAX_SUGGESTION_LEN - suggestion.length;

  return (
    <div className="no-print mt-8 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <span className="text-xs font-medium text-[var(--muted)]">
          {userVote !== undefined
            ? submittedWithNote
              ? 'Thank you — we saved your suggestion for review.'
              : 'Thank you — your feedback helps improve Brinsharp docs.'
            : 'Was this page helpful?'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={voting || userVote !== undefined}
            onClick={handleLikeClick}
            className={`lumina-focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
              userVote === true
                ? 'border-[var(--signal)]/40 bg-[var(--signal-soft)] text-[var(--signal)]'
                : 'border-[var(--line)] bg-[var(--soft)] text-[var(--muted)] hover:border-[var(--signal)]/40 hover:text-[var(--text)] disabled:opacity-60'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            <span>Like</span>
            {counts.helpful > 0 && (
              <span className="tabular-nums font-mono text-[10px] opacity-75">
                {counts.helpful}
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={voting || userVote !== undefined}
            onClick={handleDislikeClick}
            aria-expanded={showDislikeBox}
            className={`lumina-focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
              userVote === false || showDislikeBox
                ? 'border-rose-500/45 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : 'border-[var(--line)] bg-[var(--soft)] text-[var(--muted)] hover:border-rose-400/40 hover:text-[var(--text)] disabled:opacity-60'
            }`}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
            <span>Dislike</span>
            {counts.notHelpful > 0 && (
              <span className="tabular-nums font-mono text-[10px] opacity-75">
                {counts.notHelpful}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Prompt guests to sign in before voting or submitting suggestions */}
      {showAuthPrompt && !isAuthenticated && (
        <div className="lumina-popover-enter flex flex-col gap-3 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[var(--muted)]">
            <LogIn className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal)]" />
            <span>Sign in with Google to vote or share suggestions for improving this guide.</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onRequireSignIn}
              className="lumina-focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] sm:min-h-0"
            >
              <span>Sign in</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAuthPrompt(false)}
              aria-label="Dismiss sign-in prompt"
              className="rounded-lg p-1.5 text-[var(--subtle)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Clean bordered textarea box shown on Dislike for signed-in users */}
      {showDislikeBox && isAuthenticated && userVote === undefined && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!suggestion.trim()) {
              setFormError('Share a quick suggestion or choose "Dislike without note".');
              return;
            }
            void submitVote(false, suggestion);
          }}
          className="lumina-popover-enter rounded-xl border border-rose-500/30 bg-[var(--surface)] p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <MessageSquareWarning className="h-4 w-4 text-rose-500 dark:text-rose-400" />
              <span>Help us improve this guide</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowDislikeBox(false);
                setFormError(null);
              }}
              aria-label="Close suggestion box"
              className="rounded-md p-1 text-[var(--subtle)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-1 text-xs text-[var(--muted)]">
            What was confusing, outdated, or missing in <strong className="font-medium text-[var(--text)]">{post.title}</strong>?
          </p>

          <textarea
            value={suggestion}
            onChange={(e) => {
              setSuggestion(e.target.value.slice(0, MAX_SUGGESTION_LEN));
              if (formError) setFormError(null);
            }}
            rows={3}
            maxLength={MAX_SUGGESTION_LEN}
            placeholder="Share specific details or suggestions so we can fix it..."
            className="mt-3 w-full resize-y rounded-lg border border-[var(--line-strong)] bg-[var(--page)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)] placeholder:text-[var(--subtle)] transition-colors focus:border-rose-500/70 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          />

          <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[11px] text-[var(--subtle)]">
              {formError ? (
                <span className="font-medium text-rose-600 dark:text-rose-400">{formError}</span>
              ) : (
                <span className="tabular-nums">{remaining} characters left</span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={voting}
                onClick={() => void submitVote(false)}
                className="lumina-focus-ring inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)] disabled:opacity-60 sm:min-h-0"
              >
                Dislike without note
              </button>
              <button
                type="submit"
                disabled={voting}
                className="lumina-focus-ring inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-60 sm:min-h-0"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{voting ? 'Submitting...' : 'Submit Feedback'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
