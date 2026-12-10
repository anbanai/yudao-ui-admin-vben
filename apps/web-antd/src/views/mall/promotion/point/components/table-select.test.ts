import { createApp } from 'vue';

import { expect, it, vi } from 'vitest';

import TableSelect from './table-select.vue';

const { grid, modal, events } = vi.hoisted(() => ({
  grid: {
    getCheckboxReserveRecords: vi.fn(),
    getCheckboxRecords: vi.fn(),
    setCheckboxRow: vi.fn(),
  },
  modal: { close: vi.fn(), getData: vi.fn() },
  events: { init: () => {}, confirm: () => {} },
}));
vi.mock('#/adapter/vxe-table', () => ({
  useVbenVxeGrid({
    gridEvents,
  }: {
    gridEvents: { initRendered: (event: unknown) => void };
  }) {
    events.init = () => gridEvents.initRendered({ $table: grid });
    return [{ template: '<div />' }, { grid }];
  },
}));
vi.mock('@vben/common-ui', () => ({
  useVbenModal({ onConfirm }: { onConfirm: () => void }) {
    events.confirm = onConfirm;
    return [{ template: '<div><slot /></div>' }, modal];
  },
}));
vi.mock('#/api/mall/promotion/point', () => ({
  getPointActivityPage: vi.fn(),
}));

it('restores saved activities from every page and confirms only the remaining checked rows', () => {
  const change = vi.fn();
  const saved = [{ id: 7 }, { id: 8 }];
  modal.getData.mockReturnValue(saved);
  const app = createApp(TableSelect, { multiple: true, onChange: change });
  app.mount(document.createElement('div'));
  try {
    events.init();
    expect(grid.setCheckboxRow).toHaveBeenCalledWith(saved, true);
    grid.getCheckboxReserveRecords.mockReturnValue([{ id: 7 }]);
    grid.getCheckboxRecords.mockReturnValue([{ id: 9 }]);
    events.confirm();
    expect(change).toHaveBeenCalledWith([{ id: 7 }, { id: 9 }]);
  } finally {
    app.unmount();
  }
});
