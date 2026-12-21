type OrangeShowcasePosition = {
  depth: "back" | "front";
  rotation: number;
  scale: number;
  x: string;
  y: string;
  mobile?: { x: string; y: string };
};

// Fixed poses keep illustrations in the artwork band without changing layout.
export const ORANGE_SHOWCASE_POSITIONS: OrangeShowcasePosition[] = [
  { depth: "back", rotation: -28, scale: 0.76, x: "-32vw", y: "-5cqh", mobile: { x: "-34vw", y: "-3cqh" } },
  { depth: "front", rotation: 38, scale: 0.92, x: "-43vw", y: "7cqh", mobile: { x: "-38vw", y: "8cqh" } },
  { depth: "back", rotation: -52, scale: 0.7, x: "-32vw", y: "20cqh", mobile: { x: "-33vw", y: "19cqh" } },
  { depth: "front", rotation: 24, scale: 0.8, x: "-21vw", y: "10cqh", mobile: { x: "35vw", y: "-3cqh" } },
  { depth: "front", rotation: -31, scale: 0.83, x: "22vw", y: "12cqh", mobile: { x: "38vw", y: "8cqh" } },
  { depth: "back", rotation: 45, scale: 0.72, x: "34vw", y: "18cqh", mobile: { x: "33vw", y: "19cqh" } },
  { depth: "front", rotation: -20, scale: 0.9, x: "42vw", y: "4cqh" },
  { depth: "back", rotation: 34, scale: 0.74, x: "30vw", y: "-5cqh" },
];
