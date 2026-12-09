import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

export interface BiometricCapability {
  readonly available: boolean;
  readonly enrolled: boolean;
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  if (Platform.OS === 'web') {
    return { available: false, enrolled: false };
  }

  try {
    const [hasHardware, isEnrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return { available: hasHardware, enrolled: isEnrolled };
  } catch {
    return { available: false, enrolled: false };
  }
}

export async function promptBiometricUnlock(): Promise<{
  success: boolean;
  errorMessage?: string;
}> {
  if (Platform.OS === 'web') {
    return { success: true };
  }

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Wellnest care records',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
    });
    if (result.success) {
      return { success: true };
    }
    return { success: false, errorMessage: result.error ?? 'Authentication was cancelled.' };
  } catch {
    return { success: false, errorMessage: 'Biometric authentication is unavailable on this device.' };
  }
}

/**
 * Enforces or releases Android FLAG_SECURE and iOS capture blur protection
 * when viewing sensitive hospital care plans or medication records.
 */
export async function applyScreenCapturePrivacy(blockScreenshots: boolean): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    if (blockScreenshots) {
      await ScreenCapture.preventScreenCaptureAsync('wellnest-clinical-privacy');
    } else {
      await ScreenCapture.allowScreenCaptureAsync('wellnest-clinical-privacy');
    }
  } catch {
    // No-op on unsupported simulators or headless test runners
  }
}
