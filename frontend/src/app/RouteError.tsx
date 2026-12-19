import { RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { isStaleBuildError, reloadForUpdate } from "@/lib/staleBuild";
import { NotFound } from "./NotFound";

/**
 * What a page shows when it can't open, instead of a developer error screen. It replaces the
 * whole app shell, so it carries its own masthead.
 */
export function RouteError() {
  const error = useRouteError();
  const stale = isStaleBuildError(error);

  useEffect(() => {
    if (stale) reloadForUpdate();
  }, [stale]);

  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="min-h-dvh">
      <header>
        <div className="page-wrap flex h-[3.75rem] items-center lg:h-[4.5rem]">
          <Link
            to="/"
            className="-ml-0.5 rounded-[3px] pb-1 no-underline"
            aria-label="Tailr home"
          >
            <Logo className="text-[2rem] lg:text-[2.375rem]" />
          </Link>
        </div>
        <div aria-hidden className="rule-double" />
      </header>
      {notFound ? (
        <NotFound />
      ) : (
        <main className="page-wrap pb-16 pt-10 lg:pt-16">
          <div className="max-w-[44rem]">
            <h1 className="type-display">
              {stale ? "Tailr was just updated." : "This page didn't open."}
            </h1>
            <p className="mt-4 text-[1.1875rem] leading-relaxed text-ink-2">
              {stale
                ? "Loading the new version. If this page stays, reload it."
                : "Reload it. If it keeps happening, go back to Home."}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button
                size="lg"
                icon={<RefreshCw className="size-4" aria-hidden />}
                onClick={() => window.location.reload()}
              >
                Reload the page
              </Button>
              {!stale && (
                <Button asChild variant="link">
                  <Link to="/">Go to Home</Link>
                </Button>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
