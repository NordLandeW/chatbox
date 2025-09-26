import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { extractReasoningMiddleware, wrapLanguageModel } from 'ai'
import type { ProviderModelInfo } from '../types'
import type { ModelDependencies } from '../types/adapters'
import AbstractAISDKModel from './abstract-ai-sdk'
import type { ModelInterface } from './types'
import { createFetchWithProxy, fetchRemoteModels } from './utils/fetch-proxy'

import { ProviderOptions } from 'src/shared/types'

export interface OpenAICompatibleSettings {
  apiKey: string
  apiHost: string
  model: ProviderModelInfo
  temperature?: number
  topP?: number
  useProxy?: boolean
  maxTokens?: number
  stream?: boolean
  providerOptions?: ProviderOptions
}

export default abstract class OpenAICompatible extends AbstractAISDKModel implements ModelInterface {
  public name = 'OpenAI Compatible'

  constructor(
    public options: OpenAICompatibleSettings,
    dependencies: ModelDependencies
  ) {
    super(options, dependencies)
  }

  protected getCallSettings() {
    return {
      temperature: this.options.temperature,
      topP: this.options.topP,
      maxTokens: this.options.maxTokens,
      reasoningEffort: this.options.providerOptions?.['openai-compatible']?.reasoningEffort,
    }
  }

  static isSupportTextEmbedding() {
    return true
  }

  protected getProvider() {
    return createOpenAICompatible({
      name: this.name,
      apiKey: this.options.apiKey,
      baseURL: this.options.apiHost,
      fetch: createFetchWithProxy(this.options.useProxy, this.dependencies, (options) => {
        if (options.body && typeof options.body === 'string') {
          try {
            const body = JSON.parse(options.body)
            if (this.options.providerOptions?.['openai-compatible']?.reasoningEffort) {
              body.reasoning.effort = this.options.providerOptions?.['openai-compatible']?.reasoningEffort
            }
            options.body = JSON.stringify(body)
          } catch (e) {
            console.error('Failed to parse and modify request body:', e)
          }
        }
        return options
      }),
    })
  }

  protected getChatModel() {
    const provider = this.getProvider()
    return wrapLanguageModel({
      model: provider.languageModel(this.options.model.modelId),
      middleware: extractReasoningMiddleware({ tagName: 'think' }),
    })
  }

  public async listModels(): Promise<string[]> {
    return fetchRemoteModels(
      {
        apiHost: this.options.apiHost,
        apiKey: this.options.apiKey,
        useProxy: this.options.useProxy,
      },
      this.dependencies
    ).catch((err) => {
      console.error(err)
      return []
    })
  }
}
