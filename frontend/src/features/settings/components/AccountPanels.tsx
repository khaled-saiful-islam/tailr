import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/controls";
import { Section } from "@/features/profile/components/Section";
import { Field } from "@/components/ui/Field";
import { useUpdateMe, type User } from "@/features/auth/api";
import { AppearancePicker } from "./AppearancePicker";
import { ZonePicker } from "./ZonePicker";

/** Your name, as Tailr greets you. */
export function YouPanel({
  user,
  className,
}: {
  user: User;
  className?: string;
}) {
  const [name, setName] = useState(user.name);
  const update = useUpdateMe();
  const trimmed = name.trim();
  const changed = trimmed !== user.name;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed || !changed) return;
    update.mutate(
      { name: trimmed },
      {
        onSuccess: () => toast.success("Name saved."),
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <Section
      id="you"
      className={className}
      title="You"
      description="How Tailr greets you. Your CV and website use the name in your profile."
    >
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <Field
          className="min-w-[min(100%,18rem)] flex-1"
          label="Your name"
          autoComplete="name"
          maxLength={120}
          value={name}
          error={trimmed ? undefined : "Add your name."}
          onChange={(event) => setName(event.target.value)}
        />
        <Button
          type="submit"
          disabled={!changed || !trimmed}
          loading={update.isPending}
        >
          Save
        </Button>
      </form>
      <p className="mt-4 text-[0.875rem] text-ink-2">
        You sign in with {user.username ? `${user.username} or ` : ""}
        {user.email}.
      </p>
    </Section>
  );
}

/** Time zone, appearance and email: saved the moment you change them. */
export function PreferencesPanel({
  user,
  className,
}: {
  user: User;
  className?: string;
}) {
  const update = useUpdateMe();

  const save = (body: Parameters<typeof update.mutate>[0], done: string) =>
    update.mutate(body, {
      onSuccess: () => toast.success(done),
      onError: (error) => toast.error(error.message),
    });

  return (
    <Section
      id="preferences"
      className={className}
      title="Preferences"
      description="Saved as soon as you change them."
    >
      <div className="flex flex-col gap-7">
        <ZonePicker
          label="Time zone"
          value={user.timezone}
          onChange={(timezone) =>
            timezone !== user.timezone && save({ timezone }, "Time zone saved.")
          }
          hint="Your daily job update runs at your local time, and your days in a row are counted in it."
        />

        <div className="rule-dots-top pt-5">
          <p className="type-label">Appearance</p>
          <AppearancePicker className="mt-3 max-w-[28rem]" />
          <p className="mt-4 text-[0.8125rem] text-ink-2">
            Saved to your account, so it follows you to every device. You can
            also change it from your account menu.
          </p>
        </div>

        <div className="rule-dots-top pt-5">
          <Switch
            label="Email me my daily job update"
            checked={user.email_digest}
            onCheckedChange={(email_digest) =>
              save(
                { email_digest },
                email_digest
                  ? "You'll get your daily job update by email too."
                  : "No more update emails. New jobs still show on your Jobs page.",
              )
            }
          />
          <p className="mt-1.5 pl-[3.125rem] text-[0.8125rem] text-ink-2">
            The best new jobs and how well they match you, on the days Tailr
            searches. You can also turn this off in Search settings.
          </p>
        </div>
      </div>
    </Section>
  );
}
