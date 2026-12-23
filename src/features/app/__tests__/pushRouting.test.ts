import { hrefForPush, parsePushData } from '../pushRouting';

describe('parsePushData', () => {
  it('mengubah notificationId berbentuk teks menjadi angka', () => {
    // Arrange
    const raw = { notificationId: '12', referenceType: 'MANDATE', referenceId: 5 };

    // Act
    const result = parsePushData(raw);

    // Assert
    expect(result).toEqual({ notificationId: 12, referenceType: 'MANDATE', referenceId: 5 });
  });

  it('mengembalikan objek kosong saat payload tidak ada', () => {
    // Arrange
    const raw = null;

    // Act
    const result = parsePushData(raw);

    // Assert
    expect(result).toEqual({});
  });
});

describe('hrefForPush', () => {
  it('membuka struk untuk referensi TRANSACTION', () => {
    // Arrange
    const data = { referenceType: 'TRANSACTION', referenceId: 42 };

    // Act
    const result = hrefForPush(data);

    // Assert
    expect(result).toEqual({ pathname: '/subsync/receipt/[txId]', params: { txId: '42' } });
  });

  it('membuka detail langganan untuk referensi MANDATE', () => {
    // Arrange
    const data = { referenceType: 'MANDATE', referenceId: '7' };

    // Act
    const result = hrefForPush(data);

    // Assert
    expect(result).toEqual({ pathname: '/subsync/[mandateId]', params: { mandateId: '7' } });
  });

  it.each(['abc', '0', '-3', '1.5', '../home', null])('membuka inbox saat referenceId tidak valid: %s', (referenceId) => {
    // Arrange
    const data = { referenceType: 'TRANSACTION', referenceId };

    // Act
    const result = hrefForPush(data);

    // Assert
    expect(result).toBe('/subsync/notifications');
  });

  it('membuka inbox saat payload kosong', () => {
    // Arrange
    const data = {};

    // Act
    const result = hrefForPush(data);

    // Assert
    expect(result).toBe('/subsync/notifications');
  });
});
