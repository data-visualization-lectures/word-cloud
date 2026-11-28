import type { WordCloudSettings } from '../../types'

/** アコーディオンの各セクションが受け取る開閉の props */
export interface AccordionProps {
  open: boolean
  onToggle: () => void
}

/** 設定を読み書きするセクションが受け取る props */
export interface SettingsProps {
  settings: WordCloudSettings
  onSettingsChange: (patch: Partial<WordCloudSettings>) => void
}
