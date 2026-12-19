import {
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  CircleAlert,
  FileText,
  GraduationCap,
  Mail,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  shellBadge,
  shellIconButton,
  shellSheet,
} from "@/app/layouts/shellStyles";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  type Notification,
} from "./api";
import { plainBody, plainLink, plainTitle } from "./plain";

function KindIcon({ kind }: { kind: string }) {
  const Icon = kind.endsWith(".failed")
    ? CircleAlert
    : kind.startsWith("tracker.")
      ? CalendarClock
      : kind.startsWith("message.")
        ? Mail
        : kind.startsWith("kit.") || kind.startsWith("cv.")
          ? FileText
          : kind.startsWith("learn.")
            ? GraduationCap
            : BriefcaseBusiness;
  return (
    <Icon
      className={cn(
        "size-[18px]",
        kind.endsWith(".failed") ? "text-pin" : "text-ink-2",
      )}
      aria-hidden
    />
  );
}

/** The bell: what finished while you were elsewhere. */
export function NotificationBell({
  side = "bottom",
  align = "start",
}: {
  side?: "bottom" | "right";
  align?: "start" | "end";
}) {
  const { data } = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  const openNote = (note: Notification) => {
    if (!note.read) markRead.mutate(note.id);
    setOpen(false);
    const link = plainLink(note.link);
    if (link) navigate(link);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={
          unread ? `Notifications, ${unread} unread` : "Notifications"
        }
        className={shellIconButton}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span aria-hidden className={shellBadge}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={16}
          className={cn(shellSheet, "w-[min(24rem,calc(100vw-2rem))]")}
        >
          <div className="rule-top mx-4 mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pb-2.5 pt-3">
            <h2 className="flex items-baseline gap-2">
              <span className="type-heading text-[1.5rem]">Notifications</span>
              {unread > 0 && (
                <span className="text-[0.875rem] font-semibold text-ink-2">
                  {unread} new
                </span>
              )}
            </h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAll.mutate()}
                className="min-h-9 text-[0.875rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
              >
                Mark all as read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-[0.9375rem] text-ink-2">
              Nothing yet. When Tailr finds new jobs or an application is ready,
              it shows up here.
            </p>
          ) : (
            <ul className="max-h-[min(28rem,60vh)] overflow-y-auto">
              {items.map((note) => (
                <li key={note.id} className="rule-dots mx-4 last:bg-none">
                  <button
                    type="button"
                    onClick={() => openNote(note)}
                    className="-mx-4 flex w-[calc(100%+2rem)] gap-3 px-4 py-3 text-left transition-colors hover:bg-teal-tint focus-visible:outline-offset-[-3px]"
                  >
                    <span className="mt-0.5 shrink-0">
                      <KindIcon kind={note.kind} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-[0.9375rem] leading-snug",
                          note.read ? "text-ink-2" : "font-semibold",
                        )}
                      >
                        {plainTitle(note)}
                      </span>
                      {note.body && (
                        <span className="mt-0.5 block text-[0.875rem] text-ink-2">
                          {plainBody(note)}
                        </span>
                      )}
                      <span className="mt-1 block text-[0.8125rem] text-ink-3">
                        {relativeTime(note.created_at)}
                      </span>
                    </span>
                    {!note.read && (
                      <span className="mt-2 size-2.5 shrink-0 rounded-full bg-pink">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
