import { Link } from "react-router";
import { Button } from "@/components/ui/Button";

/** An address with no page: say so plainly, and offer the one way back. */
export function NotFound() {
  return (
    <div className="page-wrap pb-16 pt-10 lg:pt-16">
      <div className="max-w-[44rem]">
        <h1 className="type-display">
          We couldn't <span className="highlight">find</span> that page.
        </h1>
        <p className="mt-4 text-[1.1875rem] leading-relaxed text-ink-2">
          The link may be old, or the page has moved.{" "}
          <span className="type-figure text-ink-3">Error 404.</span>
        </p>
        <Button asChild size="lg" className="mt-7">
          <Link to="/">Go to Home</Link>
        </Button>
      </div>
    </div>
  );
}
