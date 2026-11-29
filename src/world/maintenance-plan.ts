// South to north. The wet west return, east duct and central spine form
// independent loops. Only the lift car reaches the last row.
export const plan = [
  '######...######',
  '######.S.######',
  '#.....#.#.....#',
  '#.F...........#',
  '#.....#.#..P..#',
  '###.###.###.###',
  '#.............#',
  '#.###.#.###.#.#',
  '#.U...#.#..C..#',
  '#...#.#.#.....#',
  '#.###.#.###.#.#',
  '#.............#',
  '###.###.###.###',
  '#.....#.#.....#',
  '#..G..........#',
  '#.....#.#.....#',
  '###.###.###.###',
  '###.........###',
  '#######.#######',
  '######.E.######',
] as const;
export const bay = 2.6;
export const maintenanceOffset = -112;
export function station(col: number, row: number) {
  return { x: (col - 7) * bay, z: maintenanceOffset + (2 - row) * bay };
}
export function landmark(symbol: string) {
  const row = plan.findIndex((line) => line.includes(symbol));
  return station(plan[row].indexOf(symbol), row);
}
export const shelters = [station(1, 4), station(13, 9), station(5, 15)];
export const diesel = landmark('G');
export const lift = landmark('E');
