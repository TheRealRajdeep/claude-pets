export type DogModeOn = boolean

declare module 'claude-code' {
  interface PluginState {
    'dog-mode': { isOn: DogModeOn }
  }
}
