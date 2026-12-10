export function circleDiameter(count: number, max: number, diameter: number) {
  return count > 0 && max > 0 ? Math.max(8, diameter * Math.sqrt(count / max)) : 4;
}
