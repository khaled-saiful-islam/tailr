import { Labelled, TextArea } from "@/components/ui/controls";
import { isWholeAd, MIN_AD_TEXT } from "../adText";

/** Where a job ad's text is pasted, counting down until there's enough to go on. */
export function AdTextField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <Labelled
      label={label}
      htmlFor={id}
      hint={
        isWholeAd(value)
          ? "Looks complete."
          : `Paste the whole ad: ${MIN_AD_TEXT - value.trim().length} more characters at least.`
      }
    >
      <TextArea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="max-h-[40vh] min-h-32 overflow-y-auto"
      />
    </Labelled>
  );
}
