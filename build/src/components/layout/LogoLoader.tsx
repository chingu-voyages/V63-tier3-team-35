import { cn } from "@/lib/utils";

const sizes = {
  sm: "size-12",
  md: "size-28",
  lg: "size-40",
};

/**
 * Keyframes live with the component, not in globals.css, so the loader
 * animates wherever it is rendered. With reduced motion the mark just fades
 * in and out.
 */
const animation = `
.logo-loader-frame {
  stroke-dasharray: 1;
  animation: logo-loader-frame 1.8s ease-in-out infinite;
}
.logo-loader-bar {
  animation: logo-loader-bar 1.8s ease-in-out infinite;
}
@keyframes logo-loader-frame {
  0% { stroke-dashoffset: 1; fill-opacity: 0; opacity: 1; }
  40% { stroke-dashoffset: 0; fill-opacity: 0; }
  55%, 82% { stroke-dashoffset: 0; fill-opacity: 1; opacity: 1; }
  100% { stroke-dashoffset: 0; fill-opacity: 1; opacity: 0; }
}
@keyframes logo-loader-bar {
  0%, 35% { opacity: 0; transform: translateX(-6px); }
  55%, 82% { opacity: 1; transform: translateX(0); }
  100% { opacity: 0; transform: translateX(0); }
}
@keyframes logo-loader-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
@media (prefers-reduced-motion: reduce) {
  .logo-loader-frame, .logo-loader-bar {
    stroke-dasharray: none;
    animation: logo-loader-pulse 2s ease-in-out infinite;
  }
}
`;

/**
 * The Eventrix "E" drawing itself, shown while the app waits on the server.
 * Fills and centres in its flex parent.
 */
export function LogoLoader({
  label = "Loading",
  size = "md",
  className,
}: {
  /** Read out by screen readers and shown under the mark */
  label?: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-3 text-primary",
        className,
      )}
    >
      <svg
        viewBox="0 0 48 48"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinejoin="round"
        aria-hidden
        className={sizes[size]}
      >
        <style>{animation}</style>
        <path
          className="logo-loader-frame"
          pathLength={1}
          d="M19.5 6H41.5L36 15H25L14.5 33H35.5L30 42H7L19.5 6Z"
        />
        <path
          className="logo-loader-bar"
          d="M21.5 20H35L29.5 29H16.25L21.5 20Z"
        />
      </svg>
      <span className="text-sm font-medium text-muted-foreground">
        {label}…
      </span>
    </div>
  );
}
