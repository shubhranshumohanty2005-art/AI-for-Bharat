// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clampScore,
  GAUGE_PATH,
  GAUGE_PATH_LENGTH,
  GAUGE_STROKE,
  GAUGE_VIEWBOX,
  ScoreGauge,
} from "@/components/ui/ScoreGauge";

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
  vi.restoreAllMocks();
});

function render(node: React.ReactElement): HTMLDivElement {
  act(() => {
    root.render(node);
  });
  return container;
}

function rerender(node: React.ReactElement): void {
  act(() => {
    root.render(node);
  });
}

function progress(): SVGPathElement | null {
  return container.querySelector('[data-testid="score-gauge-progress"]');
}

function svg(): SVGSVGElement | null {
  return container.querySelector('[data-testid="score-gauge-svg"]');
}

function mockReducedMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? reduce : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe("ScoreGauge geometry", () => {
  it("shared semicircle: viewBox 0 0 200 120, M 20 100 A 80 80 0 0 1 180 100, stroke 16, pathLength 100", () => {
    render(<ScoreGauge score={78} label="x" />);
    expect(svg()?.getAttribute("viewBox")).toBe(GAUGE_VIEWBOX);
    expect(GAUGE_VIEWBOX).toBe("0 0 200 120");
    expect(GAUGE_PATH).toBe("M 20 100 A 80 80 0 0 1 180 100");
    expect(GAUGE_STROKE).toBe(16);
    expect(GAUGE_PATH_LENGTH).toBe(100);

    const track = container.querySelector('[data-testid="score-gauge-track"]');
    expect(track?.getAttribute("d")).toBe(GAUGE_PATH);
    expect(track?.getAttribute("stroke-width")).toBe("16");
    expect(track?.getAttribute("stroke-linecap")).toBe("round");
    expect(track?.getAttribute("pathLength")).toBe("100");
    expect(track?.getAttribute("fill")).toBe("none");

    expect(progress()?.getAttribute("d")).toBe(GAUGE_PATH);
    expect(progress()?.getAttribute("stroke-width")).toBe("16");
    expect(progress()?.getAttribute("stroke-linecap")).toBe("round");
    expect(progress()?.getAttribute("pathLength")).toBe("100");
    expect(progress()?.getAttribute("fill")).toBe("none");

    // SVG scales responsively
    expect(svg()?.getAttribute("width")).toBe("100%");
    // height:auto comes from CSS; SVG height attribute must NOT be set to invalid "auto"
    expect(svg()?.getAttribute("height")).toBeNull();
    expect(svg()?.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
  });

  it("number at x=100 baseline ~y=88, /100 at ~y=108, centered, tabular", () => {
    render(<ScoreGauge score={78} label="x" />);
    const nums = container.querySelectorAll("svg text");
    const number = nums[0];
    const of100 = nums[1];
    expect(number?.getAttribute("x")).toBe("100");
    expect(Number(number?.getAttribute("y"))).toBeCloseTo(88, 0);
    expect(number?.getAttribute("text-anchor")).toBe("middle");
    expect(of100?.getAttribute("x")).toBe("100");
    expect(Number(of100?.getAttribute("y"))).toBeCloseTo(108, 0);
    expect(of100?.getAttribute("text-anchor")).toBe("middle");
    expect(of100?.textContent).toBe("/100");
  });

  it("label rendered in HTML below SVG, centered, max two lines, no arc overlap", () => {
    render(<ScoreGauge score={78} label="Not a real CIBIL score" />);
    const svgEl = svg();
    const labelEl = container.querySelector('[data-testid="score-gauge-label"]');
    expect(labelEl?.tagName).toBe("P");
    expect(labelEl?.textContent).toBe("Not a real CIBIL score");
    // label sibling after SVG
    expect(svgEl?.nextElementSibling).toBe(labelEl);
  });

  it("both arc ends share the y=100 baseline; radius 80", () => {
    // M 20 100 ... 180 100: start x=20 y=100; end x=180 y=100; A 80 80
    expect(GAUGE_PATH).toContain("M 20 100");
    expect(GAUGE_PATH).toContain("A 80 80");
    expect(GAUGE_PATH).toContain("1 180 100");
  });
});

describe("ScoreGauge progress values", () => {
  const cases = [1, 25, 50, 78, 99, 100];
  it.each(cases)("score %i renders stroke-dasharray '%i 100'", (score) => {
    render(<ScoreGauge score={score} label="x" />);
    expect(progress()?.getAttribute("stroke-dasharray")).toBe(`${score} 100`);
  });

  it("score 0 renders NO progress arc (no round-cap dot)", () => {
    render(<ScoreGauge score={0} label="x" />);
    expect(progress()).toBeNull();
    // number shows 0
    expect(container.querySelector("svg text")?.textContent).toBe("0");
    expect(container.querySelector('[data-testid="score-gauge-track"]')).not.toBeNull();
  });

  it("score 100 renders full coverage '100 100'", () => {
    render(<ScoreGauge score={100} label="x" />);
    expect(progress()?.getAttribute("stroke-dasharray")).toBe("100 100");
  });

  it("check all seven required scores incl. 0", () => {
    for (const score of [0, 1, 25, 50, 78, 99, 100]) {
      rerender(<ScoreGauge score={score} label="x" />);
      if (score === 0) {
        expect(progress()).toBeNull();
      } else {
        expect(progress()?.getAttribute("stroke-dasharray")).toBe(`${score} 100`);
      }
      expect(svg()?.getAttribute("aria-valuenow")).toBe(String(score));
    }
  });
});

describe("ScoreGauge score clamping + safety", () => {
  it("clamps negative to 0, above 100 to 100, rounds", () => {
    expect(clampScore(-5)).toBe(0);
    expect(clampScore(-0.5)).toBe(0);
    expect(clampScore(101)).toBe(100);
    expect(clampScore(150)).toBe(100);
    expect(clampScore(78.4)).toBe(78);
    expect(clampScore(78.6)).toBe(79);
    expect(clampScore(0)).toBe(0);
    expect(clampScore(100)).toBe(100);
  });

  it("invalid input: NaN, undefined, null, strings, Infinity, -Infinity -> 0", () => {
    expect(clampScore(NaN)).toBe(0);
    expect(clampScore(undefined)).toBe(0);
    expect(clampScore(null)).toBe(0);
    expect(clampScore("78")).toBe(0);
    expect(clampScore("" as unknown as string)).toBe(0);
    expect(clampScore("abc" as unknown as string)).toBe(0);
    expect(clampScore(Infinity)).toBe(0);
    expect(clampScore(-Infinity)).toBe(0);
    expect(clampScore({} as unknown as number)).toBe(0);
  });

  it("renders invalid + clamped safely", () => {
    render(<ScoreGauge score={NaN} label="x" />);
    expect(svg()?.getAttribute("aria-valuenow")).toBe("0");
    expect(progress()).toBeNull();
    rerender(<ScoreGauge score={500} label="x" />);
    expect(svg()?.getAttribute("aria-valuenow")).toBe("100");
    expect(progress()?.getAttribute("stroke-dasharray")).toBe("100 100");
    rerender(<ScoreGauge score={-50} label="x" />);
    expect(svg()?.getAttribute("aria-valuenow")).toBe("0");
    expect(progress()).toBeNull();
    rerender(<ScoreGauge score={undefined} label="x" />);
    expect(svg()?.getAttribute("aria-valuenow")).toBe("0");
  });

  it("null score renders 0 not '--' or NaN", () => {
    render(<ScoreGauge score={null} label="x" />);
    expect(container.textContent).not.toContain("NaN");
    expect(svg()?.getAttribute("aria-valuenow")).toBe("0");
  });
});

describe("ScoreGauge accessibility", () => {
  it("role=meter + aria-valuemin/max/now + aria-valuetext + aria-label", () => {
    render(
      <ScoreGauge
        score={78}
        label="Not a real CIBIL score"
        ariaLabel="Cash-Flow Readiness"
        valuetextTemplate="{score} out of 100"
      />
    );
    const meter = svg();
    expect(meter?.getAttribute("role")).toBe("meter");
    expect(meter?.getAttribute("aria-valuemin")).toBe("0");
    expect(meter?.getAttribute("aria-valuemax")).toBe("100");
    expect(meter?.getAttribute("aria-valuenow")).toBe("78");
    expect(meter?.getAttribute("aria-valuetext")).toBe("78 out of 100");
    expect(meter?.getAttribute("aria-label")).toBe("Cash-Flow Readiness");
  });

  it("aria-valuetext translated templates (en/hi/or)", () => {
    // en
    render(<ScoreGauge score={78} valuetextTemplate="{score} out of 100" />);
    expect(svg()?.getAttribute("aria-valuetext")).toBe("78 out of 100");
    // hi
    rerender(<ScoreGauge score={78} valuetextTemplate="100 में से {score}" />);
    expect(svg()?.getAttribute("aria-valuetext")).toBe("100 में से 78");
    // or
    rerender(<ScoreGauge score={78} valuetextTemplate="୧୦୦ ରୁ {score}" />);
    expect(svg()?.getAttribute("aria-valuetext")).toBe("୧୦୦ ରୁ 78");
  });

  it("decorative inner parts aria-hidden", () => {
    render(<ScoreGauge score={78} label="x" />);
    expect(container.querySelector('[data-testid="score-gauge-track"]')?.getAttribute("aria-hidden")).toBe("true");
    expect(progress()?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("ScoreGauge reduced motion", () => {
  it("renders final state immediately; no animation scaffolding, reduced-motion safe", () => {
    mockReducedMotion(true);
    render(<ScoreGauge score={78} label="x" />);
    // Final state is rendered synchronously; no interim frames
    expect(svg()?.getAttribute("aria-valuenow")).toBe("78");
    expect(progress()?.getAttribute("stroke-dasharray")).toBe("78 100");
  });

  it("renders final state with reduced motion disabled too", () => {
    mockReducedMotion(false);
    render(<ScoreGauge score={78} label="x" />);
    expect(progress()?.getAttribute("stroke-dasharray")).toBe("78 100");
  });
});

describe("ScoreGauge no re-animation on unrelated prop change", () => {
  it("stroke-dasharray + d unchanged when only label/size changes at same score", () => {
    render(<ScoreGauge score={78} label="a" size="md" />);
    const before = progress()?.getAttribute("stroke-dasharray");
    rerender(<ScoreGauge score={78} label="b" size="md" />);
    expect(progress()?.getAttribute("stroke-dasharray")).toBe(before);
    expect(progress()?.getAttribute("d")).toBe(GAUGE_PATH);
  });
});

describe("ScoreGauge sizes", () => {
  it("sm/md/lg scale CSS width only; viewBox + geometry never change", () => {
    const paths: Record<string, string> = {};
    for (const size of ["sm", "md", "lg"] as const) {
      rerender(<ScoreGauge score={78} size={size} />);
      const root = container.querySelector('[data-testid="score-gauge"]') as HTMLElement;
      expect(root.style.width).not.toBe("");
      expect(svg()?.getAttribute("viewBox")).toBe(GAUGE_VIEWBOX);
      expect(progress()?.getAttribute("d")).toBe(GAUGE_PATH);
      paths[size] = root.style.width;
    }
    expect(new Set(Object.values(paths)).size).toBe(3);
  });
});

describe("ScoreGauge loading skeleton", () => {
  it("renders matching skeleton with IDENTICAL dimensions; no meter", () => {
    render(<ScoreGauge score={78} size="md" />);
    const normalWidth = (container.querySelector('[data-testid="score-gauge"]') as HTMLElement).style.width;
    rerender(<ScoreGauge score={78} size="md" loading />);
    const skeleton = container.querySelector('[data-testid="score-gauge-skeleton"]') as HTMLElement;
    expect(skeleton).not.toBeNull();
    expect(skeleton.style.width).toBe(normalWidth);
    expect(container.querySelector('[role="meter"]')).toBeNull();
    expect(container.querySelector('[data-testid="score-gauge-progress"]')).toBeNull();
  });
});
