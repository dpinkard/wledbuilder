export interface Segment {
  id: string
  label: string
  color: string  // hex e.g. "#ff0000"
  order: number
}

export interface Led {
  index: number
  segmentId: string | null
}

export interface WledSegmentConfig {
  id: number
  start: number
  stop: number
  len?: number
  grp?: number
  spc?: number
  n?: string
  col?: [number, number, number][]
  fx?: number
  sx?: number
  ix?: number
  on?: boolean
  bri?: number
}

export interface WledStatePayload {
  on?: boolean
  bri?: number
  ledmap?: number
  seg?: WledSegmentConfig[]
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface ProjectFile {
  version: number // 1: assignments only. 2: also each segment's sequence
  name: string
  ledCount: number
  segments: Segment[]
  // compact: index = led physical index, value = index into segments[] or null
  leds: (number | null)[]
  // version 2: sequences[k] lists segments[k]'s physical LEDs in ledmap order
  sequences?: number[][]
}
