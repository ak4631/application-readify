import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import PurchasePicker from '../components/PurchasePicker';
import { darkColors } from '../constants/colors';
import { fetchPlans } from '../lib/plans';
import { fetchPurchaseOptions } from '../lib/libraryAvailability';
import DayStepper from '../components/DayStepper';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) =>
    require('react').useEffect(callback, [callback]),
  useNavigation: () => ({ goBack: jest.fn() }),
  useRoute: () => ({
    params: { libraryId: 'venue', libraryName: 'Venue', category: 'library' },
  }),
}));
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    mode: 'dark',
    colors: require('../constants/colors').darkColors,
  }),
}));
jest.mock('../hooks/useServiceCatalog', () => ({
  useServiceCatalog: () => ({
    loading: false,
    error: false,
    enabled: () => true,
  }),
}));
jest.mock('../lib/plans', () => ({
  fetchPlans: jest.fn(async () => []),
  formatPlanDuration: jest.fn(),
}));
jest.mock('../lib/libraryAvailability', () => ({
  toLocalDateId: (date: Date) => date.toISOString().slice(0, 10),
  fetchPurchaseOptions: jest.fn(),
}));

const available = {
  totalSeats: 1,
  options: [{ start_time: '09:00', end_time: '13:00', seats_available: 1 }],
};
const unavailable = { totalSeats: 1, options: [] };
const flexPlan = {
  id: 'flex',
  vendor_id: 'venue',
  name: 'Flex',
  price: 10,
  currency: 'INR',
  description: null,
  duration_unit: 'HOURS' as const,
  duration_value: 4,
  daily_start: '09:00',
  daily_hours: 4,
  is_flexible: true,
};
const startDates = (screen: Renderer.ReactTestRenderer) =>
  screen.root
    .findAllByType(TouchableOpacity)
    .filter(button =>
      button.props.accessibilityLabel?.startsWith('Start date'),
    );
const reviewButton = (screen: Renderer.ReactTestRenderer) =>
  screen.root
    .findAllByType(TouchableOpacity)
    .find(button =>
      button
        .findAllByType(Text)
        .some(text => text.props.children === 'Review booking'),
    )!;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(fetchPlans).mockResolvedValue([flexPlan]);
  jest.mocked(fetchPurchaseOptions).mockResolvedValue(available);
});

afterEach(() => {
  jest.useRealTimers();
});

test('selected date has a solid contrasting fill, white text and selected accessibility state in dark mode', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  const dates = () =>
    screen.root
      .findAllByType(TouchableOpacity)
      .filter(button =>
        button.props.accessibilityLabel?.startsWith('Start date'),
      );
  const first = dates()[0];
  expect(first.props.accessibilityState.selected).toBe(true);
  expect(StyleSheet.flatten(first.props.style).backgroundColor).toBe(
    darkColors.primary,
  );
  expect(StyleSheet.flatten(first.findByType(Text).props.style).color).toBe(
    darkColors.onPrimary,
  );
  await act(async () => dates()[1].props.onPress());
  expect(dates()[0].props.accessibilityState.selected).toBe(false);
  expect(dates()[1].props.accessibilityState.selected).toBe(true);
  expect(StyleSheet.flatten(dates()[1].props.style).backgroundColor).toBe(
    darkColors.primary,
  );
  await act(async () => screen.unmount());
});

test('hides dates with no full-span window or no seats and selects the first bookable date', async () => {
  let firstDate = '';
  jest
    .mocked(fetchPurchaseOptions)
    .mockImplementation(async (_venue, _plan, date) => {
      if (!firstDate) firstDate = date;
      if (date === firstDate) return unavailable;
      const day = new Date(`${date}T12:00:00`).getDay();
      return day === 0
        ? {
            ...available,
            options: [{ ...available.options[0], seats_available: 0 }],
          }
        : available;
    });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(
    startDates(screen).some(
      button => button.props.accessibilityLabel === `Start date ${firstDate}`,
    ),
  ).toBe(false);
  expect(
    startDates(screen).every(
      button =>
        new Date(
          `${button.props.accessibilityLabel.slice(11)}T12:00:00`,
        ).getDay() !== 0,
    ),
  ).toBe(true);
  expect(startDates(screen)[0].props.accessibilityState.selected).toBe(true);
  expect(fetchPurchaseOptions).toHaveBeenCalledTimes(14);
  await act(async () => screen.unmount());
});

test('rechecks the whole Flex span and removes dates when the day count changes', async () => {
  let firstDate = '';
  jest
    .mocked(fetchPurchaseOptions)
    .mockImplementation(async (_venue, _plan, date, days) => {
      if (!firstDate) firstDate = date;
      return days === 2 && date === firstDate ? unavailable : available;
    });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  await act(async () => screen.root.findByType(DayStepper).props.onChange(2));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(
    startDates(screen).some(
      button => button.props.accessibilityLabel === `Start date ${firstDate}`,
    ),
  ).toBe(false);
  expect(startDates(screen)[0].props.accessibilityState.selected).toBe(true);
  expect(fetchPurchaseOptions).toHaveBeenLastCalledWith(
    'venue',
    'flex',
    expect.any(String),
    2,
    4,
    expect.any(AbortSignal),
  );
  expect(reviewButton(screen).props.disabled).toBe(true);
  await act(async () => screen.unmount());
});

test('shows an empty state and blocks checkout when no subscription start dates are bookable', async () => {
  jest.mocked(fetchPlans).mockResolvedValue([
    {
      ...flexPlan,
      is_flexible: false,
      duration_unit: 'MONTHS',
      duration_value: 1,
    },
  ]);
  jest.mocked(fetchPurchaseOptions).mockResolvedValue(unavailable);
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="subscription" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(startDates(screen)).toHaveLength(0);
  expect(JSON.stringify(screen.toJSON())).toContain('No bookable start dates');
  expect(reviewButton(screen).props.disabled).toBe(true);
  expect(fetchPurchaseOptions).toHaveBeenCalledWith(
    'venue',
    'flex',
    expect.any(String),
    undefined,
    undefined,
    expect.any(AbortSignal),
  );
  await act(async () => screen.unmount());
});

test('failed availability checks do not display unverified dates', async () => {
  jest.mocked(fetchPurchaseOptions).mockRejectedValue(new Error('offline'));
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(startDates(screen)).toHaveLength(0);
  expect(JSON.stringify(screen.toJSON())).toContain(
    'Could not check available start dates',
  );
  expect(reviewButton(screen).props.disabled).toBe(true);
  await act(async () => screen.unmount());
});

test('ignores a slower response for the previous span after the days change again', async () => {
  let completePrevious!: () => void;
  const previous = new Promise<typeof available>(resolve => {
    completePrevious = () => resolve(available);
  });
  jest
    .mocked(fetchPurchaseOptions)
    .mockImplementation(async (_venue, _plan, _date, days) => {
      if (days === 2) return previous;
      return days === 3 ? unavailable : available;
    });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  await act(async () => screen.root.findByType(DayStepper).props.onChange(2));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(startDates(screen)).toHaveLength(0);
  expect(reviewButton(screen).props.disabled).toBe(true);
  await act(async () => screen.root.findByType(DayStepper).props.onChange(3));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  await act(async () => completePrevious());
  expect(startDates(screen)).toHaveLength(0);
  expect(reviewButton(screen).props.disabled).toBe(true);
  await act(async () => screen.unmount());
});

test('changing daily hours recalculates full-span availability, clears the time and updates day pricing', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<PurchasePicker kind="flex" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  const hours = screen.root
    .findAllByType(TouchableOpacity)
    .filter(button =>
      /hours per day$/.test(button.props.accessibilityLabel ?? ''),
    );
  expect(hours).toHaveLength(7);
  const chooseSix = hours.find(
    button => button.props.accessibilityLabel === '6 hours per day',
  )!;
  await act(async () => chooseSix.props.onPress());
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(chooseSix.props.accessibilityState.selected).toBe(true);
  expect(
    jest
      .mocked(fetchPurchaseOptions)
      .mock.calls.slice(-14)
      .every(call => call[4] === 6),
  ).toBe(true);
  expect(screen.root.findByType(DayStepper).props.pricePerDay).toBe(60);
  expect(reviewButton(screen).props.disabled).toBe(true);
  await act(async () => screen.unmount());
});
