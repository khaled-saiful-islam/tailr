import {
  Check,
  LogOut,
  Monitor,
  Moon,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import type { ThemeChoice } from "@/app/appearance";
import { useMe, useSignOut } from "@/features/auth/api";
import { useAppearance } from "@/features/settings/useAppearance";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { shellSheet } from "./shellStyles";

const item =
  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-[0.9375rem] font-medium no-underline outline-none data-[highlighted]:bg-teal-tint focus-visible:shadow-[inset_0_0_0_2px_var(--focus)]";

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match my device", icon: Monitor },
];

function isThemeChoice(value: string): value is ThemeChoice {
  return THEMES.some((theme) => theme.value === value);
}

/** The avatar in the top bar: account, appearance, search settings, admin, sign out. */
export function AccountMenu() {
  const { data: user } = useMe();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const { choice, chooseTheme } = useAppearance();
  if (!user) return null;

  const onSignOut = () =>
    signOut.mutate(undefined, {
      onSuccess: () => navigate("/sign-in", { replace: true }),
      onError: () => toast.error("Couldn't sign you out. Try again."),
    });

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="grid size-11 shrink-0 place-items-center rounded-full bg-teal-tint text-[0.875rem] font-bold text-ink transition-[box-shadow] hover:shadow-[inset_0_0_0_1.75px_var(--ink)] data-[state=open]:shadow-[inset_0_0_0_1.75px_var(--ink)]"
        aria-label={`Account and settings, ${user.name}`}
      >
        {initials(user.name)}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className={cn(shellSheet, "w-64 p-1.5")}
        >
          <div className="rule-top mx-1 mt-1 px-1.5 pb-2 pt-3">
            <p className="text-[0.9375rem] font-semibold">{user.name}</p>
            <p className="text-[0.8125rem] text-ink-3 [overflow-wrap:anywhere]">
              {user.email}
            </p>
          </div>
          <DropdownMenu.Separator className="rule-dots my-1 h-1" />
          <DropdownMenu.Label className="px-2.5 pb-1 pt-1.5 text-[0.8125rem] font-semibold text-ink-3">
            Appearance
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={choice}
            onValueChange={(value) => {
              if (isThemeChoice(value)) chooseTheme(value);
            }}
          >
            {THEMES.map((theme) => (
              <DropdownMenu.RadioItem
                key={theme.value}
                value={theme.value}
                className={item}
              >
                <theme.icon className="size-4 text-ink-2" aria-hidden />
                {theme.label}
                <DropdownMenu.ItemIndicator className="ml-auto">
                  <Check className="size-4" aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="rule-dots my-1 h-1" />
          <DropdownMenu.Item asChild className={item}>
            <Link to="/preferences">
              <SlidersHorizontal className="size-4 text-ink-2" aria-hidden />
              Search settings
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={item}>
            <Link to="/settings">
              <Settings className="size-4 text-ink-2" aria-hidden />
              Account settings
            </Link>
          </DropdownMenu.Item>
          {user.role === "admin" && (
            <DropdownMenu.Item asChild className={item}>
              <Link to="/admin">
                <ShieldCheck className="size-4 text-ink-2" aria-hidden />
                Admin
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Separator className="rule-dots my-1 h-1" />
          <DropdownMenu.Item onSelect={onSignOut} className={item}>
            <LogOut className="size-4 text-ink-2" aria-hidden />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
