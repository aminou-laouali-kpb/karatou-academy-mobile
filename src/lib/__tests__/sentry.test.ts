import * as SentrySdk from '@sentry/react-native';

import { useKidsMode } from '@/features/kids/store';

import { initSentry } from '../sentry';

jest.mock('@sentry/react-native', () => ({ init: jest.fn() }));
jest.mock('../env', () => ({ env: { sentryDsn: 'https://cle@exemple.test/1' } }));

it('mode Kids : aucune trace de navigation jointe aux plantages', () => {
  initSentry();
  const { beforeBreadcrumb } = jest.mocked(SentrySdk.init).mock.calls[0]![0];
  const crumb = { category: 'touch', message: 'module-share' };
  expect(beforeBreadcrumb!(crumb)).toBe(crumb);
  useKidsMode.getState().setEnabled(true);
  expect(beforeBreadcrumb!(crumb)).toBeNull();
  useKidsMode.getState().setEnabled(false);
});
