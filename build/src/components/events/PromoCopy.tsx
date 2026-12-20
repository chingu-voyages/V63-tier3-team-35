"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  input,
  nativeControl,
  selectTrigger,
} from "@/components/events/EventFormFields";
import { useSignupPrompt } from "@/components/workspace/SignupPrompt";
import { GUEST_LIMIT_CODE } from "@/lib/guest-limits";
import {
  PROMO_LIMITS,
  PROMO_TONES,
  REQUIRED_DETAILS,
  confirmedDetails,
  missingDetails,
  missingFromText,
  otherDatesInText,
  type ConfirmedDetails,
  type PromoBrief,
  type PromoCopy as Copy,
  type PromoDraftRecord,
  type PromoEventInput,
  type PromoTone,
} from "@/lib/promo-details";

const EMPTY_BRIEF: PromoBrief = {
  targetAudience: "",
  purpose: "",
  tone: "friendly",
  callToAction: "",
};

const QUICK_CHANGES = [
  "Make it shorter",
  "Use a friendlier tone",
  "Make it more formal",
];

const UNREACHABLE =
  "We couldn't reach the server. Check your connection and try again.";

const textarea = `${nativeControl} py-2 leading-relaxed`;

type ApiResult = {
  ok: boolean;
  data: {
    draft?: PromoDraftRecord;
    error?: string;
    code?: string;
    fieldErrors?: Record<string, string>;
  } | null;
};

/** One JSON request; a network failure comes back as `data: null` */
async function send(
  url: string,
  method: "POST" | "PATCH" | "PUT",
  body: unknown,
): Promise<ApiResult> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: null };
  }
}

const formatCreatedAt = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

function Lines() {
  return (
    <div className="animate-pulse space-y-2" aria-hidden="true">
      <div className="h-3 w-full rounded bg-muted" />
      <div className="h-3 w-11/12 rounded bg-muted" />
      <div className="h-3 w-2/3 rounded bg-muted" />
    </div>
  );
}

function CopyButton({
  text,
  label,
  className = "h-7",
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={`${className} shrink-0 px-2.5 text-xs`}
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked (permissions, insecure origin): the text is
          // still on screen to select by hand
        }
      }}
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

/** Says which confirmed details an edited text has lost, if any */
function DetailsWarning({
  what,
  text,
  details,
}: {
  what: string;
  text: string;
  details: ConfirmedDetails;
}) {
  const missing = missingFromText(text, details);
  const otherDates = otherDatesInText(text, details.raw.date);
  if (!missing.length && !otherDates.length) return null;
  return (
    <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
      <span className="font-bold text-foreground">Check the details.</span>{" "}
      {missing.length > 0 && (
        <>
          {what} doesn&apos;t state the event&apos;s{" "}
          {REQUIRED_DETAILS.filter(({ key }) => missing.includes(key))
            .map(({ key, label }) => `${label.toLowerCase()} (${details[key]})`)
            .join(", ")}
          .{" "}
        </>
      )}
      {otherDates.length > 0 && (
        <>
          {what} mentions {otherDates.join(", ")}, which is not the
          event&apos;s date ({details.date}).
        </>
      )}
    </p>
  );
}

type EditorProps = {
  eventId: string;
  draft: PromoDraftRecord;
  details: ConfirmedDetails | null;
  /** False while the event is missing a detail the copy has to state */
  canRevise: boolean;
  onSaved: (draft: PromoDraftRecord) => void;
  onRevised: (draft: PromoDraftRecord) => void;
};

/**
 * One draft: the three pieces of copy, each editable by hand, and the box
 * for asking the AI to change it. Keyed by draft id, so switching versions
 * starts from that version's saved text.
 */
function DraftEditor({
  eventId,
  draft,
  details,
  canRevise,
  onSaved,
  onRevised,
}: EditorProps) {
  const [copy, setCopy] = useState<Copy>({
    emailSubject: draft.emailSubject,
    emailBody: draft.emailBody,
    socialCaption: draft.socialCaption,
  });
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState<"saving" | "revising" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const promptSignup = useSignupPrompt();

  const dirty = (Object.keys(copy) as (keyof Copy)[]).some(
    (key) => copy[key] !== draft[key],
  );
  const change = (key: keyof Copy) => (value: string) => {
    setCopy((current) => ({ ...current, [key]: value }));
    setSavedNote(false);
  };

  /** Saves the organizer's edits; resolves to the saved draft or null */
  async function save() {
    setBusy("saving");
    setError(null);
    setErrors({});
    const { ok, data } = await send(
      `/api/events/${eventId}/promo/${draft.id}`,
      "PATCH",
      copy,
    );
    setBusy(null);
    if (!ok || !data?.draft) {
      setErrors(data?.fieldErrors ?? {});
      setError(
        data === null
          ? UNREACHABLE
          : data.fieldErrors
            ? "Fix the fields marked above, then save again."
            : (data.error ?? "We couldn't save your edits. Please try again."),
      );
      return null;
    }
    onSaved(data.draft);
    setSavedNote(true);
    return data.draft;
  }

  async function revise(text: string) {
    const revisionRequest = text.trim();
    if (!revisionRequest)
      return setErrors({ revisionRequest: "Say what you'd like changed." });
    // The AI revises what is saved, so unsaved edits are saved first
    if (dirty && !(await save())) return;
    setBusy("revising");
    setError(null);
    setErrors({});
    const { ok, data } = await send(`/api/events/${eventId}/promo`, "POST", {
      parentDraftId: draft.id,
      revisionRequest,
    });
    setBusy(null);
    // A guest out of drafts: not a failure, a prompt to sign up
    if (data?.code === GUEST_LIMIT_CODE) return promptSignup("promo");
    if (!ok || !data?.draft) {
      setErrors(data?.fieldErrors ?? {});
      if (!data?.fieldErrors)
        setError(
          data === null
            ? UNREACHABLE
            : (data.error ??
                "We couldn't revise the copy. Your draft wasn't changed."),
        );
      return;
    }
    onRevised(data.draft);
  }

  const working = busy !== null;

  return (
    <Card className="mt-3 gap-5 p-4">
      <Field
        id="promo-email-subject"
        label="Email subject"
        error={errors.emailSubject}
      >
        {(field) => (
          <div className="flex gap-2">
            <Input
              {...field}
              className={input}
              placeholder="You're invited: Winter Demo Day"
              maxLength={PROMO_LIMITS.emailSubject}
              value={copy.emailSubject}
              disabled={working}
              onChange={(e) => change("emailSubject")(e.target.value)}
            />
            <CopyButton
              text={copy.emailSubject}
              label="email subject"
              className="h-9"
            />
          </div>
        )}
      </Field>

      <div>
        <Field
          id="promo-email-body"
          label="Email body"
          error={errors.emailBody}
        >
          {(field) => (
            <textarea
              {...field}
              rows={11}
              className={textarea}
              placeholder="The invitation your audience will read"
              maxLength={PROMO_LIMITS.emailBody}
              value={copy.emailBody}
              disabled={working}
              onChange={(e) => change("emailBody")(e.target.value)}
            />
          )}
        </Field>
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {details && (
              <DetailsWarning
                what="The email"
                text={copy.emailBody}
                details={details}
              />
            )}
          </div>
          <CopyButton text={copy.emailBody} label="email body" />
        </div>
      </div>

      <div>
        <Field
          id="promo-social-caption"
          label="Social media caption"
          error={errors.socialCaption}
        >
          {(field) => (
            <textarea
              {...field}
              rows={4}
              className={textarea}
              placeholder="A short post for your social channels"
              maxLength={PROMO_LIMITS.socialCaption}
              value={copy.socialCaption}
              disabled={working}
              onChange={(e) => change("socialCaption")(e.target.value)}
            />
          )}
        </Field>
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {copy.socialCaption.length} characters
            </p>
            {details && (
              <DetailsWarning
                what="The caption"
                text={copy.socialCaption}
                details={details}
              />
            )}
          </div>
          <CopyButton text={copy.socialCaption} label="social media caption" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-3 text-xs"
          disabled={!dirty || working}
          onClick={save}
        >
          {busy === "saving" ? "Saving…" : "Save edits"}
        </Button>
        <p className="text-xs text-muted-foreground" role="status">
          {dirty
            ? "You have unsaved edits."
            : savedNote
              ? "Edits saved."
              : draft.editedByUser
                ? "Includes your own edits."
                : ""}
        </p>
      </div>

      <form
        className="border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          revise(request);
        }}
      >
        <Field
          id="promo-revision-request"
          label="Ask for changes"
          hint="Describe what to change and the AI writes a new version. This one is kept."
          error={errors.revisionRequest}
        >
          {(field) => (
            <div className="flex gap-2">
              <Input
                {...field}
                className={input}
                placeholder="Make it shorter, or use a friendlier tone"
                maxLength={PROMO_LIMITS.revisionRequest}
                value={request}
                disabled={working || !canRevise}
                onChange={(e) => setRequest(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                className="h-9 shrink-0 px-3 text-xs"
                disabled={working || !canRevise}
              >
                {busy === "revising" ? "Revising…" : "Revise"}
              </Button>
            </div>
          )}
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK_CHANGES.map((quick) => (
            <Button
              key={quick}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              disabled={working || !canRevise}
              onClick={() => revise(quick)}
            >
              {quick}
            </Button>
          ))}
        </div>
      </form>

      <div role="status" aria-live="polite">
        {busy === "revising" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Writing a new version. This can take up to a minute.
            </p>
            <Lines />
          </div>
        )}
      </div>

      {error && !working && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </Card>
  );
}

type Props = {
  eventId: string;
  event: PromoEventInput;
  /** Called after the registration link is saved here, to reload the event */
  onEventChanged: () => void | Promise<void>;
};

/**
 * Promotional copy for an upcoming event: the organizer's brief, the email
 * and social caption the AI writes from it, and every version since.
 * Rendered only for the owning workspace: the API refuses everyone else.
 */
export function PromoCopy({ eventId, event, onEventChanged }: Props) {
  // null while the saved drafts are still loading; newest first
  const [drafts, setDrafts] = useState<PromoDraftRecord[] | null>(null);
  const [index, setIndex] = useState(0);
  const [brief, setBrief] = useState<PromoBrief>(EMPTY_BRIEF);
  const [briefOpen, setBriefOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const promptSignup = useSignupPrompt();

  const url = `/api/events/${eventId}/promo`;

  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        // A failed look-up is not worth an error: generating still works
        const saved: PromoDraftRecord[] = data?.drafts ?? [];
        setDrafts(saved);
        // The next brief starts from the last one used
        if (saved[0])
          setBrief({
            targetAudience: saved[0].targetAudience,
            purpose: saved[0].purpose,
            tone: Object.hasOwn(PROMO_TONES, saved[0].tone)
              ? saved[0].tone
              : "friendly",
            callToAction: saved[0].callToAction,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const missing = useMemo(() => missingDetails(event), [event]);
  const details = useMemo(
    () => (missing.length ? null : confirmedDetails(event)),
    [event, missing],
  );
  const draft = drafts?.[index] ?? null;
  const showBrief = drafts !== null && (briefOpen || drafts.length === 0);

  async function saveLink(e: React.FormEvent) {
    e.preventDefault();
    const registrationUrl = link.trim();
    if (!/^https?:\/\/\S+$/i.test(registrationUrl))
      return setLinkError("Enter a full link, starting with https://.");
    setSavingLink(true);
    setLinkError(null);
    const { ok, data } = await send(`/api/events/${eventId}`, "PUT", {
      registrationUrl,
    });
    if (!ok) {
      setSavingLink(false);
      return setLinkError(
        data === null
          ? UNREACHABLE
          : "We couldn't save the link. Please try again.",
      );
    }
    await onEventChanged();
    setSavingLink(false);
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setErrors({});
    const { ok, data } = await send(url, "POST", brief);
    setGenerating(false);
    // A guest out of drafts: not a failure, a prompt to sign up
    if (data?.code === GUEST_LIMIT_CODE) return promptSignup("promo");
    if (!ok || !data?.draft) {
      setErrors(data?.fieldErrors ?? {});
      if (!data?.fieldErrors)
        setError(
          data === null
            ? UNREACHABLE
            : (data.error ??
                "We couldn't write the copy. Try again in a few minutes."),
        );
      return;
    }
    const created = data.draft;
    setDrafts((current) => [created, ...(current ?? [])]);
    setIndex(0);
    setBriefOpen(false);
  }

  const setField = (key: keyof PromoBrief) => (value: string) =>
    setBrief((current) => ({ ...current, [key]: value }));

  const otherMissing = REQUIRED_DETAILS.filter(
    ({ key }) => key !== "registrationLink" && missing.includes(key),
  );

  return (
    <section className="mt-8 border-t border-border pt-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm leading-tight font-black text-foreground">
          Promotional copy
        </h2>
        {drafts !== null && drafts.length > 0 && !missing.length && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 px-3 text-xs"
            disabled={generating}
            onClick={() => setBriefOpen((open) => !open)}
          >
            {briefOpen ? "Close brief" : "New draft"}
          </Button>
        )}
      </div>

      {drafts === null && (
        <div className="mt-4">
          <Lines />
        </div>
      )}

      {drafts !== null && drafts.length === 0 && !missing.length && (
        <p className="mt-3 text-xs text-muted-foreground">
          Describe who the event is for and the AI drafts an email and a social
          media caption. The date, time, location and registration link always
          come from this event, never from the AI.
        </p>
      )}

      {/* Missing details are asked for, never made up */}
      {drafts !== null && missing.length > 0 && (
        <Card className="mt-4 gap-3 p-4">
          <p className="text-sm font-bold text-foreground">
            This event needs{" "}
            {missing.length === 1 ? "one more detail" : "a few more details"}{" "}
            first.
          </p>
          <p className="text-xs text-muted-foreground">
            Promotional copy states the event&apos;s date, time, location and
            registration link exactly as you&apos;ve confirmed them. Nothing is
            filled in for you.
          </p>
          {otherMissing.length > 0 && (
            <p className="text-xs text-foreground">
              Use <span className="font-bold">Edit event</span> to add the{" "}
              {otherMissing.map(({ label }) => label.toLowerCase()).join(", ")}.
            </p>
          )}
          {missing.includes("registrationLink") && (
            <form onSubmit={saveLink} noValidate>
              <Field
                id="promo-registration-link"
                label="Registration link"
                hint="Where people sign up. It's saved with the event."
                error={linkError ?? undefined}
              >
                {(field) => (
                  <div className="flex gap-2">
                    <Input
                      {...field}
                      type="url"
                      inputMode="url"
                      className={input}
                      placeholder="https://"
                      value={link}
                      disabled={savingLink}
                      onChange={(e) => setLink(e.target.value)}
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-9 shrink-0 px-3 text-xs"
                      disabled={savingLink}
                    >
                      {savingLink ? "Saving…" : "Save link"}
                    </Button>
                  </div>
                )}
              </Field>
            </form>
          )}
        </Card>
      )}

      {showBrief && !missing.length && (
        <Card className="mt-4 p-4">
          <form onSubmit={generate} className="grid gap-4 sm:grid-cols-6">
            <Field
              id="targetAudience"
              label="Target audience"
              error={errors.targetAudience}
              className="sm:col-span-6"
            >
              {(field) => (
                <Input
                  {...field}
                  className={input}
                  placeholder="Early-stage founders in Lagos"
                  maxLength={PROMO_LIMITS.targetAudience}
                  value={brief.targetAudience}
                  disabled={generating}
                  onChange={(e) => setField("targetAudience")(e.target.value)}
                />
              )}
            </Field>
            <Field
              id="purpose"
              label="Event purpose"
              error={errors.purpose}
              className="sm:col-span-6"
            >
              {(field) => (
                <Input
                  {...field}
                  className={input}
                  placeholder="Connect founders with investors ahead of the next funding round"
                  maxLength={PROMO_LIMITS.purpose}
                  value={brief.purpose}
                  disabled={generating}
                  onChange={(e) => setField("purpose")(e.target.value)}
                />
              )}
            </Field>
            <Field
              id="tone"
              label="Tone"
              error={errors.tone}
              className="sm:col-span-2"
            >
              {({ name, ...trigger }) => (
                <Select
                  name={name}
                  items={PROMO_TONES}
                  value={brief.tone}
                  disabled={generating}
                  onValueChange={(value) =>
                    value && setField("tone")(value as PromoTone)
                  }
                >
                  <SelectTrigger {...trigger} className={selectTrigger}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PROMO_TONES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field
              id="callToAction"
              label="Call to action"
              error={errors.callToAction}
              className="sm:col-span-4"
            >
              {(field) => (
                <Input
                  {...field}
                  className={input}
                  placeholder="Reserve your seat today"
                  maxLength={PROMO_LIMITS.callToAction}
                  value={brief.callToAction}
                  disabled={generating}
                  onChange={(e) => setField("callToAction")(e.target.value)}
                />
              )}
            </Field>
            <div className="sm:col-span-6">
              <Button
                type="submit"
                size="sm"
                className="h-8 px-3 text-xs"
                disabled={generating}
              >
                {generating ? "Writing…" : "Generate copy"}
              </Button>
            </div>
          </form>

          <div role="status" aria-live="polite">
            {generating && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Writing your copy. This can take up to a minute.
                </p>
                <Lines />
              </div>
            )}
          </div>

          {error && !generating && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}
        </Card>
      )}

      {draft && drafts && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              <span className="font-bold text-foreground">
                Version {drafts.length - index} of {drafts.length}
              </span>
              {" · "}
              {formatCreatedAt(draft.createdAt)}
              {draft.revisionRequest && ` · “${draft.revisionRequest}”`}
            </p>
            {drafts.length > 1 && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={index >= drafts.length - 1}
                  onClick={() => setIndex(index + 1)}
                >
                  Older
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={index === 0}
                  onClick={() => setIndex(index - 1)}
                >
                  Newer
                </Button>
              </div>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            For {draft.targetAudience} ·{" "}
            {PROMO_TONES[draft.tone as PromoTone] ?? draft.tone} tone ·{" "}
            {draft.callToAction}
          </p>
          <DraftEditor
            key={draft.id}
            eventId={eventId}
            draft={draft}
            details={details}
            canRevise={!missing.length}
            onSaved={(saved) =>
              setDrafts((current) =>
                (current ?? []).map((item) =>
                  item.id === saved.id ? saved : item,
                ),
              )
            }
            onRevised={(revised) => {
              setDrafts((current) => [revised, ...(current ?? [])]);
              setIndex(0);
            }}
          />
        </div>
      )}
    </section>
  );
}
