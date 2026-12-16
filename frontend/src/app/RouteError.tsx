import { RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { isStaleBuildError, reloadForUpdate } from "@/lib/staleBuild";
import { NotFound } from "./NotFound";

/**
 * What a page shows when it can't open, instead of a developer error screen. It replaces the
 * whole app shell, so it carries its own pressboard band and logo.
 */
export function RouteError() {
  const error = useRouteError();
  const stale = isStaleBuildError(error);

  useEffect(() => {
    if (stale) reloadForUpdate();
  }, [stale]);

  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="min-h-dvh bg-canvas">
      <div aria-hidden className="h-2 bg-rail" />
      <div className="mx-auto w-full max-w-[80rem] px-5 pt-6 sm:px-8 lg:px-10 xl:px-16">
        <Link
          to="/"
          className="block w-fit rounded-control"
          aria-label="Tailr home"
        >
          <Logo />
        </Link>
      </div>
      {notFound ? (
        <NotFound />
      ) : (
        <main className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-10 sm:px-8 lg:px-10 xl:px-16 lg:pt-16">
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
                <Link
                  to="/"
                  className="font-semibold text-primary underline decoration-[1.5px] underline-offset-4 dark:text-ink"
                >
                  Go to Home
                </Link>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
