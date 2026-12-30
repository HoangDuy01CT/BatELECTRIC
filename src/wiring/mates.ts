/**
 * Gợi ý chân đối khi kéo dây: từ một chân suy ra chân cùng tiếp điểm/cuộn dây ở đầu kia
 * (A1→A2, 1→2, 13→14, 11→12 và 14, 15→16 và 18, L→N, I→IC, Q→1L...). Chỉ là gợi ý, không tự nối.
 */
const NAMED: [string, string][] = [
  ['A1', 'A2'], ['L', 'N'], ['P', 'N'], ['S11', 'S12'], ['S21', 'S22'], ['AI0', 'AIC'], ['AI1', 'AIC'], ['AI2', 'AIC'], ['AI3', 'AIC'],
  ['U', 'U2'], ['V', 'V2'], ['W', 'W2'], ['U1', 'U2'], ['V1', 'V2'], ['W1', 'W2'], ['L1', 'T1'], ['L2', 'T2'], ['L3', 'T3'], ['EA', 'EB'],
];

export function matePins(ids: string[], id: string): string[] {
  const has = new Set(ids);
  const pairs: [string, string][] = NAMED.filter(([a, b]) => has.has(a) && has.has(b));
  for (const x of ids) {
    if (/^I\d+$/.test(x) && has.has('IC')) pairs.push([x, 'IC']);
    if (/^Q\d+$/.test(x) && has.has('1L')) pairs.push([x, '1L']);
    if (!/^\d+$/.test(x)) continue;
    const n = Number(x);
    const last = n % 10;
    if (last % 2 === 0) continue; // chỉ xuất phát từ số lẻ
    const cand = x.length === 1 ? [n + 1] : last === 3 || last === 7 ? [n + 1] : [n + 1, n + 3];
    for (const c of cand) if (has.has(String(c))) pairs.push([x, String(c)]);
  }
  const out = new Set<string>();
  for (const [a, b] of pairs) {
    if (a === id) out.add(b);
    if (b === id) out.add(a);
  }
  return [...out];
}
