export type DayPhase = 'night' | 'dawn' | 'morning' | 'midday' | 'afternoon' | 'sunset';

export const MINUTES_PER_REAL_SECOND = 0.5;

export class GameClock {
  minutes = 7 * 60;
  day = 1;
  speed = 1;
  paused = false;
  private lastWholeMinute = -1;
  private lastHour = -1;
  private listeners: Array<(minutes: number, day: number) => void> = [];
  private hourListeners: Array<(hour: number, day: number) => void> = [];

  get hour(): number {
    return Math.floor(this.minutes / 60);
  }

  get minutesOfDay(): number {
    return this.minutes;
  }

  get phase(): DayPhase {
    return phaseForHour(this.hour);
  }

  get isNight(): boolean {
    return this.hour < 5.5 || this.hour >= 19.5;
  }

  get timeLabel(): string {
    const h24 = Math.floor(this.minutes / 60);
    const m = Math.floor(this.minutes % 60);
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  advance(dtSeconds: number) {
    if (this.paused) return;
    const delta = dtSeconds * MINUTES_PER_REAL_SECOND * this.speed;
    this.minutes += delta;
    let dayChanged = false;
    while (this.minutes >= 1440) {
      this.minutes -= 1440;
      this.day += 1;
      dayChanged = true;
      this.emit(this.minutes, this.day);
    }
    const whole = Math.floor(this.minutes);
    if (whole !== this.lastWholeMinute) {
      this.lastWholeMinute = whole;
      this.emit(this.minutes, this.day);
    }
    const hour = Math.floor(this.minutes / 60);
    if (hour !== this.lastHour) {
      this.lastHour = hour;
      this.hourListeners.forEach((fn) => fn(hour, this.day));
    }
    if (dayChanged) {
      this.emit(this.minutes, this.day);
    }
  }

  setTime(minutes: number, day?: number) {
    this.minutes = ((minutes % 1440) + 1440) % 1440;
    if (day !== undefined) this.day = day;
    this.lastWholeMinute = Math.floor(this.minutes);
    this.lastHour = Math.floor(this.minutes / 60);
    this.emit(this.minutes, this.day);
  }

  onMinute(fn: (minutes: number, day: number) => void) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((f) => f !== fn);
    };
  }

  onHour(fn: (hour: number, day: number) => void) {
    this.hourListeners.push(fn);
    return () => {
      this.hourListeners = this.hourListeners.filter((f) => f !== fn);
    };
  }

  private emit(minutes: number, day: number) {
    for (const fn of this.listeners) fn(minutes, day);
  }
}

export function phaseForHour(hour: number): DayPhase {
  if (hour < 5.5) return 'night';
  if (hour < 7.5) return 'dawn';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'midday';
  if (hour < 17) return 'afternoon';
  if (hour < 19.5) return 'sunset';
  return 'night';
}
