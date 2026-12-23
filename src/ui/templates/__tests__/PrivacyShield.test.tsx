import { act, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { PrivacyShield } from '../PrivacyShield';

const remove = jest.fn();
let change: (s: AppStateStatus) => void;

const covered = () => screen.toJSON() !== null;

/** Mock Jest bawaan React Native mengisi `currentState` dengan fungsi, jadi nilainya diganti langsung. */
const setCurrentState = (state: AppStateStatus) => Object.assign(AppState, { currentState: state });

beforeEach(() => {
  setCurrentState('active');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    change = listener as typeof change;
    return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

describe('PrivacyShield', () => {
  it.each(['inactive', 'background'] as const)('menutup saldo saat app %s', async (state) => {
    // Arrange
    await render(<PrivacyShield />);

    // Act
    await act(async () => change(state));

    // Assert
    expect(covered()).toBe(true);
  });

  it('membuka layar lagi saat app aktif', async () => {
    // Arrange
    await render(<PrivacyShield />);
    await act(async () => change('background'));

    // Act
    await act(async () => change('active'));

    // Assert
    expect(covered()).toBe(false);
  });

  it('langsung menutup saat dirender ketika app tidak aktif', async () => {
    // Arrange
    setCurrentState('inactive');

    // Act
    await render(<PrivacyShield />);

    // Assert
    expect(covered()).toBe(true);
  });
});
