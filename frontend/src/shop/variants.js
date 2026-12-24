export const options = (p) => p.options;
export const units = (p, option) => (p.fabric ? Number(option) : 1);
export const isCustomCut = (p, o) =>
  Boolean(
    p?.fabric &&
      p.customCut &&
      typeof o === "string" &&
      /^\d+(?:\.\d{1,2})?$/.test(o) &&
      String(Number(o)) === o &&
      Number(o) >= 0.5 &&
      Number(o) <= 25 &&
      Math.abs(Math.round(Number(o) * 4) - Number(o) * 4) < 1e-6,
  );
export const hasOption = (p, o) =>
  Boolean(p && (p.options.includes(o) || isCustomCut(p, o)));
