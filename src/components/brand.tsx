import { cn } from "./ui";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm",
        className,
      )}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 5.2C10.2 4.1 7.3 4.4 6.5 6.7c-.3 1.2.2 2.2.9 3.1.6.8.8 1.7 1 2.7.2.9.5 1.6.9 1.6.6 0 .6-1.2.8-2.1.2-.8.4-1.3 1-1.3s.8.5 1 1.3c.2.9.2 2.1.8 2.1.4 0 .7-.7.9-1.6.2-1 .4-1.9 1-2.7.7-.9 1.2-1.9.9-3.1-.8-2.3-3.7-2.6-5.5-1.5Z"
          fill="currentColor"
        />
        <path
          d="M17 6.5v3.2M18.6 8.1h-3.2"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
