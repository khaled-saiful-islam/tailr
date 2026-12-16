/**
 * Shared motion. The app moves at three moments only: the date stamp landing, a stage tab
 * sliding to its new hue, and the hue band running across the page top. Everything respects
 * reduced motion (MotionConfig reducedMotion="user" in the app's providers).
 *
 * - Reveal: shows its content at once (kept for its API).
 * - Stagger / StaggerItem: show their items at once (kept for their API).
 * - CountUp: a number counting up to its value when it comes into view ("93%", "RM 12,000").
 * - CSS utilities: `hover-lift` (a row shades on hover), `press` (a quick give when
 *   pressed), `animate-pop` (menus and popovers open from their trigger).
 */
export { Reveal, EASE } from "./Reveal";
export { Stagger, StaggerItem } from "./Stagger";
export { CountUp } from "@/public/motion";
