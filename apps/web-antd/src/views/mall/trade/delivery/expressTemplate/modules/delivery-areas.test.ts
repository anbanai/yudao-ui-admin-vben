import { expect, it } from 'vitest';

import { indexAreas } from './delivery-areas';

const regions = indexAreas([
  { id: 810_000, name: '香港特别行政区' },
  { id: 820_000, name: '澳门特别行政区' },
  { id: 710_000, name: '台湾省' },
  {
    id: 530_000,
    name: '云南省',
    children: [
      {
        id: 530_100,
        name: '昆明市',
        children: [
          { id: 530_102, name: '五华区' },
          { id: 530_103, name: '盘龙区' },
        ],
      },
      { id: 530_300, name: '曲靖市' },
    ],
  },
]);

it('can exclude Hong Kong, Macao and Taiwan from a nationwide template', () => {
  const ids = regions.expand([1]);
  const group = regions.sections.find((entry) => entry.name === '港澳台')!;
  expect(group.items).toHaveLength(3);
  for (const id of group.leaves) ids.delete(id);
  expect(regions.compact(ids, [1])).toEqual([530_000]);
});

it('keeps a partial province or city scoped to the selected districts', () => {
  const ids = regions.expand([530_000]);
  ids.delete(530_300);
  expect(regions.compact(ids)).toEqual([530_100]);
  ids.delete(530_102);
  expect(regions.compact(ids)).toEqual([530_103]);
});

it('preserves the priority of unmodified historical rules and unknown identifiers', () => {
  for (const ids of [[1], [530_102, 530_103], [999_999]]) {
    expect(regions.compact(regions.expand(ids), ids)).toEqual(ids);
  }
});
