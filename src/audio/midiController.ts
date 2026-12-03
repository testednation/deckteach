import { MidiActionId } from '../types/dj';

export interface MidiMessageEvent {
  type: 'cc' | 'note';
  channel: number;
  code: number;
  value: number;
  deviceName: string;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export const MIDI_ACTION_META: { id: MidiActionId; label: string; kind: 'button' | 'fader' }[] = [
  { id: 'crossfader', label: 'Master Crossfader', kind: 'fader' },
  { id: 'playA', label: 'Deck A Play / Pause', kind: 'button' },
  { id: 'playB', label: 'Deck B Play / Pause', kind: 'button' },
  { id: 'tempoA', label: 'Deck A Tempo Fader', kind: 'fader' },
  { id: 'tempoB', label: 'Deck B Tempo Fader', kind: 'fader' },
  { id: 'eqLowA', label: 'Deck A Low EQ', kind: 'fader' },
  { id: 'eqLowB', label: 'Deck B Low EQ', kind: 'fader' },
  { id: 'filterA', label: 'Deck A Color Filter', kind: 'fader' },
  { id: 'filterB', label: 'Deck B Color Filter', kind: 'fader' }
];

type MessageHandler = (msg: MidiMessageEvent) => void;
type DeviceChangeHandler = (devices: MidiDeviceInfo[]) => void;

class WebMidiBridge {
  private access: MIDIAccess | null = null;
  private listeners = new Set<MessageHandler>();
  private deviceListeners = new Set<DeviceChangeHandler>();

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public async connect(): Promise<{ ok: boolean; devices: MidiDeviceInfo[]; error?: string }> {
    if (!this.isSupported()) {
      return {
        ok: false,
        devices: [],
        error: 'Web MIDI is not supported in this browser (try Chrome or Edge on desktop).'
      };
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.bindInputs();
      this.access.onstatechange = () => {
        this.bindInputs();
        const devs = this.getDevices();
        this.deviceListeners.forEach((cb) => cb(devs));
      };
      return { ok: true, devices: this.getDevices() };
    } catch {
      return {
        ok: false,
        devices: [],
        error: 'MIDI permission denied or unavailable inside this browser context.'
      };
    }
  }

  private bindInputs() {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      input.onmidimessage = (ev: MIDIMessageEvent) => {
        const data = ev.data;
        if (!data || data.length < 3) return;
        const status = data[0] & 0xf0;
        const channel = data[0] & 0x0f;
        const code = data[1];
        const value = data[2];

        if (status === 0xb0) {
          this.emit({
            type: 'cc',
            channel,
            code,
            value,
            deviceName: input.name || 'MIDI Device'
          });
        } else if (status === 0x90 && value > 0) {
          this.emit({
            type: 'note',
            channel,
            code,
            value,
            deviceName: input.name || 'MIDI Device'
          });
        }
      };
    });
  }

  private emit(msg: MidiMessageEvent) {
    this.listeners.forEach((cb) => cb(msg));
  }

  public getDevices(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name || 'USB MIDI Controller',
        manufacturer: input.manufacturer || 'Generic'
      });
    });
    return list;
  }

  public onMessage(cb: MessageHandler): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onDevicesChange(cb: DeviceChangeHandler): () => void {
    this.deviceListeners.add(cb);
    return () => this.deviceListeners.delete(cb);
  }
}

export const midiBridge = new WebMidiBridge();
