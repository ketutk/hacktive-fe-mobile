import { distanceMeters, formatDistance, isOutOfCoverage, nearbyLocations, routeHref } from '../nearby';
import type { HelpLocation } from '../types';

const MONAS = { latitude: -6.1754, longitude: 106.8272 };
const place = (id: string, latitude: number, type: HelpLocation['type'] = 'branch'): HelpLocation => ({ id, name: id, type, address: '-', position: { latitude, longitude: 106.8272 } });

describe('distanceMeters', () => {
  it('menghitung jarak garis lurus Jakarta ke Bandung sekitar 116 km', () => {
    // Arrange
    const bandung = { latitude: -6.9175, longitude: 107.6191 };

    // Act
    const meters = distanceMeters(MONAS, bandung);

    // Assert
    expect(meters / 1000).toBeGreaterThan(115);
    expect(meters / 1000).toBeLessThan(125);
  });

  it('nol untuk titik yang sama', () => {
    // Arrange
    const point = MONAS;

    // Act
    const meters = distanceMeters(point, point);

    // Assert
    expect(meters).toBe(0);
  });
});

describe('formatDistance', () => {
  it.each([
    [847, '850 m'],
    [994, '990 m'],
    [996, '1,0 km'],
    [1234, '1,2 km'],
    [9949, '9,9 km'],
    [9951, '10 km'],
    [12_400, '12 km'],
  ])('%d meter menjadi %s', (meters, expected) => {
    // Arrange
    const input = meters;

    // Act
    const text = formatDistance(input);

    // Assert
    expect(text).toBe(expected);
  });
});

describe('nearbyLocations', () => {
  const items = [place('jauh', -7), place('atm', -6.3, 'atm'), place('dekat', -6.18)];

  it('mengurutkan dari yang terdekat saat posisi diketahui', () => {
    // Arrange
    const from = MONAS;

    // Act
    const result = nearbyLocations(items, 'all', from);

    // Assert
    expect(result.map((i) => i.id)).toEqual(['dekat', 'atm', 'jauh']);
  });

  it('mempertahankan urutan asli tanpa posisi', () => {
    // Arrange
    const from = null;

    // Act
    const result = nearbyLocations(items, 'branch', from);

    // Assert
    expect(result.map((i) => i.id)).toEqual(['jauh', 'dekat']);
  });
});

describe('isOutOfCoverage', () => {
  it.each([
    { jarak: [50_000, 90_000], expected: false },
    { jarak: [50_001, 90_000], expected: true },
    { jarak: [undefined], expected: false },
    { jarak: [], expected: false },
  ])('jarak $jarak di luar jangkauan = $expected', ({ jarak, expected }) => {
    // Arrange
    const items = jarak.map((distanceM) => ({ ...place('a', -6), distanceM }));

    // Act
    const result = isOutOfCoverage(items);

    // Assert
    expect(result).toBe(expected);
  });
});

describe('routeHref', () => {
  it.each([
    { os: 'ios', expected: 'https://maps.apple.com/?daddr=-6.1754,106.8272' },
    { os: 'android', expected: 'geo:-6.1754,106.8272?q=-6.1754,106.8272(Cabang%20A%20%28Lt%201%29)' },
  ])('membuat tautan rute untuk $os', ({ os, expected }) => {
    // Arrange
    const target = { name: 'Cabang A (Lt 1)', position: MONAS };

    // Act
    const href = routeHref(target, os);

    // Assert
    expect(href).toBe(expected);
  });
});
