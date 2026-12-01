import type { ComponentPropsWithoutRef } from "react";

type ContainerProps = ComponentPropsWithoutRef<"div">;

/** Centers content with consistent side gutters (16px on phones, wider on desktop). */
export function Container({ className = "", ...props }: ContainerProps) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 ${className}`} {...props} />;
}
