import { fromReminderChoice, reminderHelp, reminderLabel, toReminderChoice } from '../reminder';

describe('toReminderChoice', () => {
  it.each([
    { daysBefore: 7, isEnabled: true, expected: '7' },
    { daysBefore: 3, isEnabled: false, expected: 'off' },
    { daysBefore: 4, isEnabled: true, expected: '3' },
    { daysBefore: 0, isEnabled: true, expected: '3' },
  ])('H-$daysBefore aktif=$isEnabled menjadi $expected', ({ daysBefore, isEnabled, expected }) => {
    // Arrange
    const input = [daysBefore, isEnabled] as const;

    // Act
    const choice = toReminderChoice(...input);

    // Assert
    expect(choice).toBe(expected);
  });
});

describe('fromReminderChoice', () => {
  it.each([
    { choice: '5', last: 2, expected: { daysBefore: 5, isEnabled: true } },
    { choice: 'off', last: 2, expected: { daysBefore: 2, isEnabled: false } },
    { choice: 'off', last: 4, expected: { daysBefore: 3, isEnabled: false } },
  ] as const)('$choice dengan nilai terakhir $last', ({ choice, last, expected }) => {
    // Arrange
    const input = [choice, last] as const;

    // Act
    const body = fromReminderChoice(...input);

    // Assert
    expect(body).toEqual(expected);
  });
});

describe('teks pengingat', () => {
  it.each([
    { choice: 'off', label: 'Nonaktif', help: 'Tidak ada pengingat. Tagihan tetap didebet otomatis di hari H.' },
    { choice: '2', label: 'H-2', help: 'Kami kabari 2 hari sebelum saldo terpotong.' },
  ] as const)('$label', ({ choice, label, help }) => {
    // Arrange
    const selected = choice;

    // Act
    const texts = [reminderLabel(selected), reminderHelp(selected)];

    // Assert
    expect(texts).toEqual([label, help]);
  });
});
