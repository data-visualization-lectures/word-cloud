import { useCallback, useRef, useState } from 'react'
import './App.css'
import { ControlsPanel } from './components/ControlsPanel'
import { WordCloudPreview, type WordCloudPreviewHandle } from './components/WordCloudPreview'
import { useKuromojiTokenizer } from './hooks/useKuromojiTokenizer'
import { useProjectFromUrl } from './hooks/useProjectFromUrl'
import { useProjectState } from './hooks/useProjectState'
import { useToolHeader } from './hooks/useToolHeader'
import { useWordFrequencies } from './hooks/useWordFrequencies'
import { useI18n } from './i18n'
import { blobToBase64 } from './lib/image-utils'
import {
  getToolHeader,
  showProcessingToast,
  showToast,
  type ProjectContext,
  type ProjectSaveMeta,
} from './lib/toolHeader'

/** いま開いているプロジェクト（保存済みで、上書き保存できるときだけ id を持つ） */
interface CurrentProject {
  id: string | null
  name: string
}

function App() {
  const { t } = useI18n()
  const previewRef = useRef<WordCloudPreviewHandle>(null)
  const { tokenizer, loading: tokenizerLoading, error: tokenizerError } = useKuromojiTokenizer()
  const [currentProject, setCurrentProject] = useState<CurrentProject>({ id: null, name: '' })

  const {
    text,
    stopwordsText,
    settings,
    inputMode,
    wordMerges,
    viewMode,
    showBoundingBoxes,
    generatedText,
    hasGenerated,
    isGeneratedStale,
    actions,
    applyProjectData,
    getProjectData,
  } = useProjectState({
    deferInitialGeneration: Boolean(new URLSearchParams(window.location.search).get('projectId')),
  })

  const applyOpenedProject = useCallback(
    (projectData: unknown, context: ProjectContext | null, fallbackId: string | null) => {
      setCurrentProject({
        id: context?.canOverwrite ? context.projectId || fallbackId : null,
        name: context?.projectName || '',
      })
      applyProjectData(projectData)
    },
    [applyProjectData],
  )

  const { supersede } = useProjectFromUrl({
    onLoaded: (projectData, projectId, context) => applyOpenedProject(projectData, context, projectId),
  })

  const handleSaveClick = async () => {
    if (!hasGenerated) {
      showToast(t('toast.generateFirst'), 'error')
      return
    }
    if (isGeneratedStale) {
      showToast(t('toast.regenerateBeforeSave'), 'error')
      return
    }
    try {
      const header = getToolHeader()
      if (!header) {
        showToast(t('toast.saveError'), 'error')
        return
      }
      showProcessingToast(t('processing.savePrep'))
      // サムネイルを作る間の編集で内容が食い違わないよう、先に保存内容を確定させる
      const data = getProjectData()
      const blob = await previewRef.current?.getThumbnailBlob()
      const thumbnailDataUri = blob ? await blobToBase64(blob) : null
      header.showSaveModal({
        name: currentProject.name,
        data,
        thumbnailDataUri,
        existingProjectId: currentProject.id,
      })
    } catch (error) {
      console.error(error)
      showToast(t('toast.saveError'), 'error')
    }
  }

  useToolHeader({
    onSaveClick: handleSaveClick,
    onProjectLoad: (projectData, meta) => {
      // 画面からプロジェクトを開いたら、URL 指定のプロジェクトで上書きしない
      supersede()
      applyOpenedProject(projectData, meta, null)
    },
    onProjectSave: (meta: ProjectSaveMeta) => setCurrentProject({ id: meta.id, name: meta.name }),
  })

  const wordFrequencies = useWordFrequencies({
    generatedText,
    inputMode,
    tokenizer,
    stopwordsText,
    wordMerges,
    settings,
  })

  const previewStatus = (() => {
    if (inputMode === 'text') {
      if (tokenizerError) return t(tokenizerError)
      if (tokenizerLoading && !tokenizer) return t('status.loadingDict')
    }
    if (!hasGenerated) return t('status.pressGenerate')
    if (!generatedText?.trim()) return t('status.enterText')
    if (!wordFrequencies.length) return t('status.noWords')
    return null
  })()

  return (
    <div className="app-shell">
      <main className="word-cloud-app">
        <ControlsPanel
          text={text}
          onTextChange={actions.setText}
          stopwordsText={stopwordsText}
          onStopwordsChange={actions.setStopwordsText}
          settings={settings}
          onSettingsChange={actions.patchSettings}
          onApplyPreset={actions.applyPreset}
          tokenCount={wordFrequencies.length}
          words={wordFrequencies}
          inputMode={inputMode}
          onInputModeChange={actions.setInputMode}
          onGenerate={actions.generate}
          hasGenerated={hasGenerated}
          showBoundingBoxes={showBoundingBoxes}
          onShowBoundingBoxesChange={actions.setShowBoundingBoxes}
          onExcludeWord={actions.excludeWord}
          onMergeWords={actions.mergeWords}
        />
        <WordCloudPreview
          ref={previewRef}
          words={wordFrequencies}
          settings={settings}
          statusMessage={previewStatus}
          viewMode={viewMode}
          showBoundingBoxes={showBoundingBoxes}
          projectName={currentProject.name}
          onViewModeChange={actions.setViewMode}
          onRelayout={actions.relayout}
          onExcludeWord={actions.excludeWord}
        />
      </main>
    </div>
  )
}

export default App
