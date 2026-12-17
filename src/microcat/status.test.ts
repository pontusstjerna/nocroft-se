import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duration, extraRows, parseStatus } from './status.ts'

const BATTERY = {
  voltage: 3.9,
  percent: 68,
  charging: false,
  docked: false,
  current_ma: -182.4,
  power_w: 0.711,
  shunt_mv: -1.82,
}

test('a full status message is read as it is', () => {
  const status = parseStatus({
    type: 'status',
    battery: BATTERY,
    cpu_temp_c: 48.3,
    wifi_dbm: -56,
    uptime_s: 125,
  })
  assert.deepEqual(status.battery, BATTERY)
  assert.equal(status.batteryError, null)
  assert.deepEqual(extraRows(status), [
    ['On the dock', 'No'],
    ['Battery current', '−182 mA'],
    ['Battery power', '0.71 W'],
    ['Shunt voltage', '−1.82 mV'],
    ['Processor', '48.3 °C'],
    ['WiFi signal', '-56 dBm'],
    ['Running for', '2 min'],
  ])
})

test('charging shows as a current into the battery', () => {
  const status = parseStatus({
    battery: { ...BATTERY, charging: true, docked: true, current_ma: 431.6 },
  })
  assert.equal(status.battery?.charging, true)
  const rows = new Map(extraRows(status))
  assert.equal(rows.get('On the dock'), 'Yes')
  assert.equal(rows.get('Battery current'), '+432 mA')
})

test('a battery monitor that cannot be read is reported, not hidden', () => {
  const status = parseStatus({
    battery: null,
    battery_error: 'No answer from the battery monitor.',
    uptime_s: 12,
  })
  assert.equal(status.battery, null)
  assert.deepEqual(extraRows(status), [
    ['Battery monitor', 'No answer from the battery monitor.'],
    ['Running for', '12 s'],
  ])
})

test('odd values become null instead of ending up on the page', () => {
  const status = parseStatus({
    battery: { voltage: 'high', percent: 50 },
    cpu_temp_c: '48',
    wifi_dbm: null,
  })
  assert.equal(status.battery, null)
  assert.deepEqual(extraRows(status), [])
  assert.equal(parseStatus({ battery: 'full' }).battery, null)
})

test('a current too small to matter has no sign', () => {
  const status = parseStatus({ battery: { ...BATTERY, current_ma: -0.3 } })
  assert.equal(new Map(extraRows(status)).get('Battery current'), '0 mA')
})

test('durations read naturally', () => {
  assert.equal(duration(59), '59 s')
  assert.equal(duration(3599), '59 min')
  assert.equal(duration(3 * 3600 + 5 * 60), '3 h 5 min')
  assert.equal(duration(72 * 3600), '3 days')
})
