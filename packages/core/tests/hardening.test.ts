import { describe, expect, test } from 'vitest';
import {
  HARDENING_DEVICE_MATRIX,
  runDeviceMatrixRegression,
} from '../src/index';

describe('Phase 17 Hardening: Device Matrix, RAM/Battery & Soak 72h', () => {
  test('HARDENING_DEVICE_MATRIX covers at least 8 devices (9 exact) and passes all regression checks', () => {
    expect(HARDENING_DEVICE_MATRIX.length).toBeGreaterThanOrEqual(8);
    expect(HARDENING_DEVICE_MATRIX.length).toBe(9);

    const report = runDeviceMatrixRegression();
    expect(report.passed).toBe(true);
    expect(report.androidCount).toBe(5);
    expect(report.iosCount).toBe(4);
    expect(report.passedDevices).toBe(9);
  });
});
