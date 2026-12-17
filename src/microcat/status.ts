/** What the battery monitor on the robot measures. */
export interface BatteryStatus {
  /** Volts. */
  voltage: number
  /** 0 to 100, estimated from the voltage of the single lithium cell. */
  percent: number
  charging: boolean
  /** True when the dock seems to power the robot: charging, or full and not draining. */
  docked: boolean
  /** Current into the battery in mA. Negative while the battery feeds the robot. */
  current_ma: number
  power_w: number
  /** The raw voltage across the measuring resistor, in mV. */
  shunt_mv: number
}

/** What the robot reports about itself. */
export interface RobotStatus {
  /** Null when the battery monitor cannot be read. `batteryError` then says why. */
  battery: BatteryStatus | null
  batteryError: string | null
  cpuTemperature: number | null
  /** WiFi signal in dBm. Closer to zero is stronger. */
  wifiSignal: number | null
  /** Seconds since the robot's software started. */
  uptime: number | null
}

/** Read a status message from the robot. Anything missing or odd becomes null. */
export function parseStatus(message: Record<string, unknown>): RobotStatus {
  return {
    battery: parseBattery(message.battery),
    batteryError:
      typeof message.battery_error === 'string' ? message.battery_error : null,
    cpuTemperature: numberOrNull(message.cpu_temp_c),
    wifiSignal: numberOrNull(message.wifi_dbm),
    uptime: numberOrNull(message.uptime_s),
  }
}

function parseBattery(raw: unknown): BatteryStatus | null {
  if (typeof raw !== 'object' || raw === null) return null
  const battery = raw as Record<string, unknown>
  const voltage = numberOrNull(battery.voltage)
  const percent = numberOrNull(battery.percent)
  if (voltage === null || percent === null) return null
  return {
    voltage,
    percent,
    charging: battery.charging === true,
    docked: battery.docked === true,
    current_ma: numberOrNull(battery.current_ma) ?? 0,
    power_w: numberOrNull(battery.power_w) ?? 0,
    shunt_mv: numberOrNull(battery.shunt_mv) ?? 0,
  }
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * The figures that are not shown all the time, as label and text. The
 * battery level, voltage and charging state are left out: the page always
 * shows those.
 */
export function extraRows(status: RobotStatus): [string, string][] {
  const rows: [string, string][] = []
  const { battery } = status
  if (battery) {
    rows.push(
      ['On the dock', battery.docked ? 'Yes' : 'No'],
      ['Battery current', `${signed(battery.current_ma, 0)} mA`],
      ['Battery power', `${battery.power_w.toFixed(2)} W`],
      ['Shunt voltage', `${signed(battery.shunt_mv, 2)} mV`]
    )
  }
  if (status.batteryError) rows.push(['Battery monitor', status.batteryError])
  if (status.cpuTemperature !== null) {
    rows.push(['Processor', `${status.cpuTemperature.toFixed(1)} °C`])
  }
  if (status.wifiSignal !== null) {
    rows.push(['WiFi signal', `${status.wifiSignal} dBm`])
  }
  if (status.uptime !== null)
    rows.push(['Running for', duration(status.uptime)])
  return rows
}

/** A number with its sign always shown, so charging (+) and draining (−) read at a glance. */
function signed(value: number, decimals: number): string {
  const text = Math.abs(value).toFixed(decimals)
  if (Number(text) === 0) return text
  return (value > 0 ? '+' : '−') + text
}

export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 1) return `${Math.floor(seconds)} s`
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours} h ${minutes % 60} min`
  return `${Math.floor(hours / 24)} days`
}
