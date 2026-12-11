export type DogModeOn = boolean
export type PetKind = 'dogs' | 'cats' | 'both'

declare module 'claude-code' {
  interface PluginState {
    'dog-mode': { isOn: DogModeOn; kind: PetKind }
  }
}
