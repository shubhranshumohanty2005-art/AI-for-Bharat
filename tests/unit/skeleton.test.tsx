// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Skeleton } from "@/components/ui/skeleton/Skeleton";
import { SkeletonCircle } from "@/components/ui/skeleton/SkeletonCircle";
import { SkeletonChart } from "@/components/ui/skeleton/SkeletonChart";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function render(node: React.ReactElement): HTMLDivElement {
  act(() => {
    root.render(node);
  });
  return container;
}

describe("Skeleton kit", () => {
  it("Skeleton renders a shimmering placeholder with reserved dimensions and testid", () => {
    const el = render(<Skeleton width={120} height={24} radius="control" />);
    const block = el.querySelector('[data-testid="skeleton-block"]');
    expect(block).not.toBeNull();
    expect(block?.className).toContain("skeleton-block");
    expect(block?.className).toContain("animate-shimmer");
    expect((block as HTMLElement).style.width).toBe("120px");
    expect((block as HTMLElement).style.height).toBe("24px");
    expect(block?.getAttribute("aria-hidden")).toBe("true");
  });

  it("Skeleton supports pulse variant and custom testid", () => {
    const el = render(<Skeleton width="50%" height={10} radius="sm" pulse testId="pulse-x" />);
    const block = el.querySelector('[data-testid="pulse-x"]');
    expect(block).not.toBeNull();
    expect(block?.className).toContain("animate-pulse");
  });

  it("SkeletonCircle renders a round placeholder with matching dimensions", () => {
    const el = render(<SkeletonCircle size={48} />);
    const circle = el.querySelector('[data-testid="skeleton-circle"]');
    expect(circle).not.toBeNull();
    expect(circle?.className).toContain("skeleton-circle");
    expect(circle?.className).toContain("rounded-full");
    expect((circle as HTMLElement).style.width).toBe("48px");
    expect((circle as HTMLElement).style.height).toBe("48px");
  });

  it("SkeletonChart ring variant renders chart placeholder with testid", () => {
    const el = render(<SkeletonChart variant="ring" />);
    expect(el.querySelector('[data-testid="skeleton-chart"]')).not.toBeNull();
  });

  it("SkeletonChart bar variant renders chart placeholder with testid", () => {
    const el = render(<SkeletonChart variant="bar" />);
    expect(el.querySelector('[data-testid="skeleton-chart"]')).not.toBeNull();
  });
});
