import { Plus } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Switch, TextArea } from "@/components/ui/controls";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";

/** What a project needs to start with; the rest (highlights) can follow in Profile. */
export interface NewProject {
  name: string;
  role: string | null;
  url: string | null;
  summary: string | null;
  ongoing: boolean;
}

const EMPTY = { name: "", role: "", url: "", summary: "", ongoing: false };

const orNull = (value: string) => value.trim() || null;

/**
 * "Add a project", where the work is shown (My CV, My website): a short form for a
 * finished or ongoing project. It always lands in the profile, so every CV and the
 * website stay in step; highlights are added later in Profile.
 */
export function AddProjectButton({
  onAdd,
  label = "Add a project",
  className,
}: {
  onAdd: (project: NewProject) => Promise<unknown>;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const summaryId = useId();

  const set = (change: Partial<typeof EMPTY>) =>
    setForm((current) => ({ ...current, ...change }));

  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) {
      setForm(EMPTY);
      setProblem(null);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setProblem("Give the project a name.");
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      await onAdd({
        name: form.name.trim(),
        role: orNull(form.role),
        url: orNull(form.url),
        summary: orNull(form.summary),
        ongoing: form.ongoing,
      });
      setOpen(false);
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Couldn't add the project.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        icon={<Plus className="size-4" />}
        onClick={() => toggle(true)}
        className={className}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        onOpenChange={toggle}
        title="Add a project"
        description="Finished work, a side project, open source or research. It goes into your profile, so your CV and website both get it."
      >
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field
            label="Project name"
            value={form.name}
            required
            autoFocus
            onChange={(event) => set({ name: event.target.value })}
          />
          <Field
            label="Your role"
            hint="For example: Solo builder, Tech lead, Maintainer."
            value={form.role}
            onChange={(event) => set({ role: event.target.value })}
          />
          <Field
            label="Link"
            hint="A demo, the code, or a write-up."
            value={form.url}
            onChange={(event) => set({ url: event.target.value })}
          />
          <div className="grid gap-1.5">
            <label htmlFor={summaryId} className="type-label">
              What it is
            </label>
            <TextArea
              id={summaryId}
              rows={3}
              value={form.summary}
              onChange={(event) => set({ summary: event.target.value })}
            />
          </div>
          <Switch
            label="I'm still working on it"
            checked={form.ongoing}
            onCheckedChange={(ongoing) => set({ ongoing })}
          />
          {problem && (
            <p role="alert" className="text-[0.875rem] font-semibold text-pin">
              {problem}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Add project
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
