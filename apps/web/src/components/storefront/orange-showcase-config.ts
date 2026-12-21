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
  { depth: "back", rotation: -28, scale: 0.76, x: "-38vw", y: "-9vh", mobile: { x: "-34vw", y: "-5vh" } },
  { depth: "front", rotation: 38, scale: 0.92, x: "-42vw", y: "1vh" },
  { depth: "back", rotation: -52, scale: 0.7, x: "-31vw", y: "16vh", mobile: { x: "-36vw", y: "12vh" } },
  { depth: "front", rotation: 24, scale: 0.8, x: "-13vw", y: "25vh" },
  { depth: "front", rotation: -31, scale: 0.83, x: "18vw", y: "24vh" },
  { depth: "back", rotation: 45, scale: 0.72, x: "34vw", y: "17vh", mobile: { x: "35vw", y: "10vh" } },
  { depth: "front", rotation: -20, scale: 0.9, x: "43vw", y: "1vh" },
  { depth: "back", rotation: 34, scale: 0.74, x: "36vw", y: "-7vh", mobile: { x: "36vw", y: "-6vh" } },
];
