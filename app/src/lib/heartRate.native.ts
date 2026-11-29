/** Pulsómetro Bluetooth estándar (R-201) con react-native-ble-plx. Ver `heartRate.ts`. */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BleManager, type Device, type Subscription } from 'react-native-ble-plx';
import type { HrListener } from './heartRate';
export type { HrListener } from './heartRate';

const HR_SERVICE = '0000180d-0000-1000-8000-00805f9b34fb';
const HR_CHAR = '00002a37-0000-1000-8000-00805f9b34fb';
const SAVED_KEY = 'fittrack.hrdevice.v1';

export const hrAvailable = true;

let manager: BleManager | null = null;
let device: Device | null = null;
let sub: Subscription | null = null;

const mgr = () => (manager ??= new BleManager());

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** base64 → bytes (sin dependencia: el valor BLE son pocos bytes). */
function bytes(base64: string): number[] {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of base64) {
    if (ch === '=') break;
    const v = B64.indexOf(ch);
    if (v < 0) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

/** Primer byte = flags; bit 0: 0 = BPM en 1 byte, 1 = en 2 bytes (little-endian). */
function parseBpm(base64: string): number | null {
  const b = bytes(base64);
  if (b.length < 2) return null;
  const wide = (b[0] & 0x01) === 1;
  const bpm = wide ? b[1] | (b[2] << 8) : b[1];
  return bpm > 0 && bpm < 300 ? bpm : null;
}

function listen(d: Device, onBpm: HrListener) {
  sub?.remove();
  sub = d.monitorCharacteristicForService(HR_SERVICE, HR_CHAR, (err, c) => {
    if (err || !c?.value) return;
    const bpm = parseBpm(c.value);
    if (bpm != null) onBpm(bpm);
  });
}

export async function connectHeartRate(onBpm: HrListener): Promise<string | null> {
  try {
    // Android 12+: permiso de Bluetooth cercano (el plugin lo declara; aquí se pide).
    if (Platform.OS === 'android') {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PermissionsAndroid } = require('react-native');
      await PermissionsAndroid.requestMultiple([
        'android.permission.BLUETOOTH_SCAN',
        'android.permission.BLUETOOTH_CONNECT',
        'android.permission.ACCESS_FINE_LOCATION',
      ]);
    }
    const found = await new Promise<Device | null>((resolve) => {
      let done = false;
      const stop = (d: Device | null) => {
        if (done) return;
        done = true;
        mgr().stopDeviceScan();
        resolve(d);
      };
      mgr().startDeviceScan([HR_SERVICE], null, (err, d) => {
        if (err) return stop(null);
        if (d) stop(d);
      });
      setTimeout(() => stop(null), 12000); // 12 s buscando
    });
    if (!found) return null;
    device = await found.connect();
    await device.discoverAllServicesAndCharacteristics();
    listen(device, onBpm);
    device.onDisconnected(() => {
      sub?.remove();
      sub = null;
    });
    void AsyncStorage.setItem(SAVED_KEY, found.id);
    return found.name || found.localName || 'Pulsómetro';
  } catch {
    return null;
  }
}

export async function disconnectHeartRate(): Promise<void> {
  try {
    sub?.remove();
    sub = null;
    if (device) await device.cancelConnection();
    device = null;
  } catch {
    /* ya desconectado */
  }
}

export async function hasSavedHeartRate(): Promise<boolean> {
  try {
    return !!(await AsyncStorage.getItem(SAVED_KEY));
  } catch {
    return false;
  }
}
