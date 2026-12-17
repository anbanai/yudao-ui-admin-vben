export interface AreaNode {
  id?: number;
  name: string;
  children?: AreaNode[];
}

export interface Region {
  id: number;
  name: string;
  children: Region[];
  leaves: number[];
}

const groups: [string, number[]][] = [
  ['东北', [21, 22, 23]],
  ['华东', [31, 32, 33, 34, 35, 36, 37]],
  ['华中', [41, 42, 43]],
  ['华南', [44, 45, 46]],
  ['华北', [11, 12, 13, 14, 15]],
  ['西北', [61, 62, 63, 64, 65]],
  ['西南', [50, 51, 52, 53, 54]],
  ['港澳台', [71, 81, 82]],
];

export function indexAreas(areas: AreaNode[]) {
  const byId = new Map<number, Region>();
  function index(nodes: AreaNode[]): Region[] {
    return nodes.flatMap(({ id, name, children }) => {
      if (id === undefined) return [];
      const sub = index(children ?? []);
      const leaves = sub.length > 0 ? sub.flatMap((node) => node.leaves) : [id];
      const region = { id, name, children: sub, leaves };
      byId.set(id, region);
      return [region];
    });
  }
  const provinces = index(areas);
  const all = provinces.flatMap((item) => item.leaves);
  // 历史全国规则保存的是 Area.ID_CHINA，地区接口从省级开始返回。
  byId.set(1, { id: 1, name: '全国', leaves: all, children: provinces });
  const remaining = new Map(provinces.map((item) => [item.id, item]));
  const sections = [...groups, ['其他', []] as [string, number[]]].flatMap(
    ([name, codes]) => {
      const items =
        codes.length > 0
          ? codes.flatMap((code) => {
              const item = remaining.get(code * 10_000);
              if (!item) return [];
              remaining.delete(item.id);
              return [item];
            })
          : [...remaining.values()];
      return items.length > 0
        ? [{ name, items, leaves: items.flatMap((item) => item.leaves) }]
        : [];
    },
  );
  function expand(ids: number[]) {
    return new Set(ids.flatMap((id) => byId.get(id)?.leaves ?? [id]));
  }
  function compact(selected: Set<number>, original: number[] = []) {
    const initial = expand(original);
    if (
      initial.size === selected.size &&
      [...initial].every((id) => selected.has(id))
    )
      return [...original];
    function collect(node: Region): number[] {
      if (node.leaves.every((id) => selected.has(id))) return [node.id];
      return node.children.flatMap(collect);
    }
    return [
      ...provinces.flatMap((province) => collect(province)),
      ...[...selected].filter((id) => !byId.has(id)),
    ];
  }
  return { all, byId, sections, expand, compact };
}
